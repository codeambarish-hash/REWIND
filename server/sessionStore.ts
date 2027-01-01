import crypto from 'node:crypto';
import type { GitHubAccountInfo, GitHubActivityReport } from './githubTypes.ts';

export const STATE_TTL_SECONDS = 10 * 60; // 10 minutes
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const MAX_PENDING_STATES = 1000;
const MAX_SESSIONS = 2000;
const MAX_RATE_LIMIT_BUCKETS = 5000;
const REDIS_REQUEST_TIMEOUT_MS = 8_000;
const MAX_STORED_REPORT_BYTES = 900_000; // Keep individual Redis values under 1 MB

export const HEX_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

export interface PendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

export interface StoredSessionEntry {
  accessToken: string;
  grantedScope: string;
  user: GitHubAccountInfo;
  expiresAt: number;
  lastActivityReport: GitHubActivityReport | null;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

export type SessionStoreMode = 'upstash-redis' | 'memory-dev' | 'unconfigured';

export interface SessionStoreStatus {
  mode: SessionStoreMode;
  configured: boolean;
  missingVars: string[];
  error: string | null;
}

export class SessionStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SessionStoreError';
  }
}

export interface SessionStore {
  readonly mode: Exclude<SessionStoreMode, 'unconfigured'>;
  saveOAuthState(state: string, entry: PendingStateEntry, ttlSeconds?: number): Promise<void>;
  /**
   * Atomically retrieves AND deletes a pending OAuth state entry so replay across
   * concurrent serverless instances is impossible.
   */
  consumeOAuthStateAtomic(state: string): Promise<PendingStateEntry | null>;
  saveSession(sessionId: string, entry: StoredSessionEntry, ttlSeconds?: number): Promise<void>;
  getSession(sessionId: string): Promise<StoredSessionEntry | null>;
  updateSessionActivityReport(sessionId: string, report: GitHubActivityReport): Promise<void>;
  deleteSession(sessionId: string): Promise<void>;
  checkRateLimit(key: string, maxRequests: number, windowMs: number): Promise<RateLimitCheckResult>;
  ping?(): Promise<boolean>;
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function isValidTokenFormat(value: unknown): value is string {
  return typeof value === 'string' && HEX_TOKEN_PATTERN.test(value);
}

function stateRedisKey(state: string): string {
  return `ghr:state:${sha256Hex(state)}`;
}

function sessionRedisKey(sessionId: string): string {
  return `ghr:session:${sha256Hex(sessionId)}`;
}

function rateLimitRedisKey(key: string): string {
  return `ghr:rl:${sha256Hex(key)}`;
}

function validateUpstashUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new SessionStoreError('UPSTASH_REDIS_REST_URL is not a valid URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new SessionStoreError('UPSTASH_REDIS_REST_URL must use HTTPS.');
  }
  return trimmed;
}

const ATOMIC_RATE_LIMIT_LUA = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
return {count, ttl}
`;

export interface UpstashRedisOptions {
  url: string;
  token: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Persistent serverless-safe session, OAuth state, and rate-limit store backed by
 * Upstash Redis REST API. Uses native fetch (zero extra dependencies) and hashes
 * all tokens/state IDs with SHA-256 before storing them as Redis keys.
 */
export class UpstashRedisSessionStore implements SessionStore {
  readonly mode = 'upstash-redis' as const;
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: UpstashRedisOptions) {
    this.baseUrl = validateUpstashUrl(options.url);
    const trimmedToken = options.token.trim();
    if (!trimmedToken) {
      throw new SessionStoreError('UPSTASH_REDIS_REST_TOKEN is empty.');
    }
    this.token = trimmedToken;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? REDIS_REQUEST_TIMEOUT_MS;
  }

  private async executeCommand<T>(command: Array<string | number>): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(this.baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(command),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new SessionStoreError(
          `Session store responded with HTTP ${response.status}.`,
        );
      }

      const payload = (await response.json().catch(() => null)) as {
        result?: T;
        error?: string;
      } | null;

      if (!payload || typeof payload !== 'object') {
        throw new SessionStoreError('Session store returned an invalid response.');
      }
      if (payload.error) {
        throw new SessionStoreError('Session store command failed.');
      }
      return payload.result as T;
    } catch (err) {
      if (err instanceof SessionStoreError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new SessionStoreError('Session store request timed out.');
      }
      throw new SessionStoreError('Unable to reach persistent session store.');
    } finally {
      clearTimeout(timer);
    }
  }

  async saveOAuthState(
    state: string,
    entry: PendingStateEntry,
    ttlSeconds = STATE_TTL_SECONDS,
  ): Promise<void> {
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));
    await this.executeCommand<string>([
      'SET',
      stateRedisKey(state),
      JSON.stringify(entry),
      'EX',
      safeTtl,
    ]);
  }

  async consumeOAuthStateAtomic(state: string): Promise<PendingStateEntry | null> {
    if (!isValidTokenFormat(state)) return null;
    const raw = await this.executeCommand<string | null>(['GETDEL', stateRedisKey(state)]);
    if (!raw || typeof raw !== 'string') return null;
    try {
      const parsed = JSON.parse(raw) as Partial<PendingStateEntry>;
      if (
        typeof parsed.nonceHash !== 'string' ||
        typeof parsed.expiresAt !== 'number' ||
        !Number.isFinite(parsed.expiresAt)
      ) {
        return null;
      }
      if (parsed.expiresAt <= Date.now()) {
        return null;
      }
      return { nonceHash: parsed.nonceHash, expiresAt: parsed.expiresAt };
    } catch {
      return null;
    }
  }

  async saveSession(
    sessionId: string,
    entry: StoredSessionEntry,
    ttlSeconds = SESSION_TTL_SECONDS,
  ): Promise<void> {
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));
    const serialized = JSON.stringify(entry);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_STORED_REPORT_BYTES) {
      const trimmedEntry: StoredSessionEntry = { ...entry, lastActivityReport: null };
      await this.executeCommand<string>([
        'SET',
        sessionRedisKey(sessionId),
        JSON.stringify(trimmedEntry),
        'EX',
        safeTtl,
      ]);
      return;
    }
    await this.executeCommand<string>([
      'SET',
      sessionRedisKey(sessionId),
      serialized,
      'EX',
      safeTtl,
    ]);
  }

  async getSession(sessionId: string): Promise<StoredSessionEntry | null> {
    if (!isValidTokenFormat(sessionId)) return null;
    const raw = await this.executeCommand<string | null>(['GET', sessionRedisKey(sessionId)]);
    if (!raw || typeof raw !== 'string') return null;
    try {
      const parsed = JSON.parse(raw) as Partial<StoredSessionEntry>;
      if (
        typeof parsed.accessToken !== 'string' ||
        typeof parsed.grantedScope !== 'string' ||
        !parsed.user ||
        typeof parsed.expiresAt !== 'number' ||
        !Number.isFinite(parsed.expiresAt)
      ) {
        return null;
      }
      if (parsed.expiresAt <= Date.now()) {
        await this.deleteSession(sessionId);
        return null;
      }
      return {
        accessToken: parsed.accessToken,
        grantedScope: parsed.grantedScope,
        user: parsed.user,
        expiresAt: parsed.expiresAt,
        lastActivityReport: parsed.lastActivityReport ?? null,
      };
    } catch {
      return null;
    }
  }

  async updateSessionActivityReport(
    sessionId: string,
    report: GitHubActivityReport,
  ): Promise<void> {
    const existing = await this.getSession(sessionId);
    if (!existing) return;
    const remainingSeconds = Math.max(1, Math.ceil((existing.expiresAt - Date.now()) / 1000));
    await this.saveSession(
      sessionId,
      { ...existing, lastActivityReport: report },
      remainingSeconds,
    );
  }

  async deleteSession(sessionId: string): Promise<void> {
    if (!isValidTokenFormat(sessionId)) return;
    await this.executeCommand<number>(['DEL', sessionRedisKey(sessionId)]);
  }

  async checkRateLimit(
    key: string,
    maxRequests: number,
    windowMs: number,
  ): Promise<RateLimitCheckResult> {
    const result = await this.executeCommand<[number, number]>([
      'EVAL',
      ATOMIC_RATE_LIMIT_LUA,
      1,
      rateLimitRedisKey(key),
      Math.max(1000, Math.floor(windowMs)),
    ]);

    const count = Array.isArray(result) && typeof result[0] === 'number' ? result[0] : 1;
    const ttlMs =
      Array.isArray(result) && typeof result[1] === 'number' && result[1] > 0
        ? result[1]
        : windowMs;

    const retryAfterSeconds = Math.max(1, Math.ceil(ttlMs / 1000));
    if (count > maxRequests) {
      return { allowed: false, retryAfterSeconds, remaining: 0 };
    }
    return {
      allowed: true,
      retryAfterSeconds,
      remaining: Math.max(0, maxRequests - count),
    };
  }

  async ping(): Promise<boolean> {
    const result = await this.executeCommand<string>(['PING']);
    return result === 'PONG';
  }
}

interface RateLimitWindowEntry {
  count: number;
  resetAt: number;
}

const globalDevStore = globalThis as typeof globalThis & {
  __ghRewindPendingStates?: Map<string, PendingStateEntry>;
  __ghRewindSessions?: Map<string, StoredSessionEntry>;
  __ghRewindRateLimits?: Map<string, RateLimitWindowEntry>;
};

/**
 * Local-development and unit-test only in-memory store.
 * Never selected automatically in production or on Vercel.
 */
export class InMemoryDevSessionStore implements SessionStore {
  readonly mode = 'memory-dev' as const;
  private readonly pendingStates: Map<string, PendingStateEntry>;
  private readonly sessions: Map<string, StoredSessionEntry>;
  private readonly rateLimits: Map<string, RateLimitWindowEntry>;

  constructor(isolated = false) {
    if (isolated) {
      this.pendingStates = new Map();
      this.sessions = new Map();
      this.rateLimits = new Map();
    } else {
      this.pendingStates = globalDevStore.__ghRewindPendingStates ??= new Map();
      this.sessions = globalDevStore.__ghRewindSessions ??= new Map();
      this.rateLimits = globalDevStore.__ghRewindRateLimits ??= new Map();
    }
  }

  async saveOAuthState(
    state: string,
    entry: PendingStateEntry,
    _ttlSeconds = STATE_TTL_SECONDS,
  ): Promise<void> {
    const now = Date.now();
    for (const [k, v] of this.pendingStates.entries()) {
      if (v.expiresAt <= now) this.pendingStates.delete(k);
    }
    while (this.pendingStates.size >= MAX_PENDING_STATES) {
      const oldest = this.pendingStates.keys().next().value;
      if (!oldest) break;
      this.pendingStates.delete(oldest);
    }
    this.pendingStates.set(stateRedisKey(state), entry);
  }

  async consumeOAuthStateAtomic(state: string): Promise<PendingStateEntry | null> {
    if (!isValidTokenFormat(state)) return null;
    const key = stateRedisKey(state);
    const entry = this.pendingStates.get(key);
    if (!entry) return null;
    this.pendingStates.delete(key);
    if (entry.expiresAt <= Date.now()) return null;
    return entry;
  }

  async saveSession(
    sessionId: string,
    entry: StoredSessionEntry,
    _ttlSeconds = SESSION_TTL_SECONDS,
  ): Promise<void> {
    const now = Date.now();
    for (const [k, v] of this.sessions.entries()) {
      if (v.expiresAt <= now) this.sessions.delete(k);
    }
    while (this.sessions.size >= MAX_SESSIONS) {
      const oldest = this.sessions.keys().next().value;
      if (!oldest) break;
      this.sessions.delete(oldest);
    }
    this.sessions.set(sessionRedisKey(sessionId), entry);
  }

  async getSession(sessionId: string): Promise<StoredSessionEntry | null> {
    if (!isValidTokenFormat(sessionId)) return null;
    const key = sessionRedisKey(sessionId);
    const entry = this.sessions.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.sessions.delete(key);
      return null;
    }
    return entry;
  }

  async updateSessionActivityReport(
    sessionId: string,
    report: GitHubActivityReport,
  ): Promise<void> {
    const existing = await this.getSession(sessionId);
    if (existing) {
      this.sessions.set(sessionRedisKey(sessionId), {
        ...existing,
        lastActivityReport: report,
      });
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    if (!isValidTokenFormat(sessionId)) return;
    this.sessions.delete(sessionRedisKey(sessionId));
  }

  async checkRateLimit(
    key: string,
    maxRequests: number,
    windowMs: number,
  ): Promise<RateLimitCheckResult> {
    const now = Date.now();
    const bucketKey = rateLimitRedisKey(key);
    if (this.rateLimits.size >= MAX_RATE_LIMIT_BUCKETS) {
      for (const [k, v] of this.rateLimits.entries()) {
        if (v.resetAt <= now) this.rateLimits.delete(k);
      }
      while (this.rateLimits.size >= MAX_RATE_LIMIT_BUCKETS) {
        const oldest = this.rateLimits.keys().next().value;
        if (!oldest) break;
        this.rateLimits.delete(oldest);
      }
    }

    const existing = this.rateLimits.get(bucketKey);
    if (!existing || existing.resetAt <= now) {
      this.rateLimits.set(bucketKey, { count: 1, resetAt: now + windowMs });
      return {
        allowed: true,
        retryAfterSeconds: Math.ceil(windowMs / 1000),
        remaining: Math.max(0, maxRequests - 1),
      };
    }

    if (existing.count >= maxRequests) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
        remaining: 0,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      remaining: Math.max(0, maxRequests - existing.count),
    };
  }
}

export function isProductionRuntime(env: NodeJS.ProcessEnv = process.env): boolean {
  return env['NODE_ENV'] === 'production' || env['VERCEL'] === '1';
}

export function resolveSessionStore(env: NodeJS.ProcessEnv = process.env): {
  store: SessionStore | null;
  status: SessionStoreStatus;
} {
  const redisUrl = (env['UPSTASH_REDIS_REST_URL'] || '').trim();
  const redisToken = (env['UPSTASH_REDIS_REST_TOKEN'] || '').trim();

  const missingVars: string[] = [];
  if (!redisUrl) missingVars.push('UPSTASH_REDIS_REST_URL');
  if (!redisToken) missingVars.push('UPSTASH_REDIS_REST_TOKEN');

  if (redisUrl && redisToken) {
    try {
      const store = new UpstashRedisSessionStore({ url: redisUrl, token: redisToken });
      return {
        store,
        status: {
          mode: 'upstash-redis',
          configured: true,
          missingVars: [],
          error: null,
        },
      };
    } catch (err) {
      return {
        store: null,
        status: {
          mode: 'unconfigured',
          configured: false,
          missingVars: [],
          error:
            err instanceof Error
              ? err.message
              : 'Invalid Upstash Redis configuration.',
        },
      };
    }
  }

  // Partial configuration always fails closed so misconfigured environments never go unnoticed
  if (missingVars.length === 1) {
    return {
      store: null,
      status: {
        mode: 'unconfigured',
        configured: false,
        missingVars,
        error: `Incomplete persistent session store configuration. Missing ${missingVars.join(', ')}.`,
      },
    };
  }

  // Fail closed in production and on Vercel — NEVER silently fall back to insecure in-memory sessions
  if (isProductionRuntime(env)) {
    return {
      store: null,
      status: {
        mode: 'unconfigured',
        configured: false,
        missingVars,
        error:
          'Persistent session storage is required in production. Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.',
      },
    };
  }

  // Local non-production development only
  return {
    store: new InMemoryDevSessionStore(false),
    status: {
      mode: 'memory-dev',
      configured: true,
      missingVars: [],
      error: null,
    },
  };
}
