import crypto from 'node:crypto';
import type { GitHubAccountInfo, GitHubActivityReport } from './githubTypes.ts';
import {
  SESSION_TTL_SECONDS,
  STATE_TTL_SECONDS,
  isValidTokenFormat,
  sha256Hex,
  type PendingStateEntry,
  type StoredSessionEntry,
} from './sessionStore.ts';

export { isValidTokenFormat, sha256Hex };

const STATE_TTL_MS = STATE_TTL_SECONDS * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;
const MAX_SESSIONS = 2000;
const MAX_RATE_LIMIT_BUCKETS = 5000;

interface RateLimitWindowEntry {
  count: number;
  resetAt: number;
}

export type OAuthSessionEntry = StoredSessionEntry;

const globalStore = globalThis as typeof globalThis & {
  __ghRewindPendingStates?: Map<string, PendingStateEntry>;
  __ghRewindSessions?: Map<string, OAuthSessionEntry>;
  __ghRewindRateLimits?: Map<string, RateLimitWindowEntry>;
  __ghRewindInFlightCollections?: Map<string, Promise<GitHubActivityReport>>;
};

const pendingStates = (globalStore.__ghRewindPendingStates ??= new Map<string, PendingStateEntry>());
const sessions = (globalStore.__ghRewindSessions ??= new Map<string, OAuthSessionEntry>());
const rateLimitBuckets = (globalStore.__ghRewindRateLimits ??= new Map<string, RateLimitWindowEntry>());
const inFlightCollections = (globalStore.__ghRewindInFlightCollections ??= new Map<
  string,
  Promise<GitHubActivityReport>
>());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';
export const DEFAULT_TARGET_USERNAME = 'codeambarish-hash';
// Strictly minimal read-only scope: public profile & public contribution history (no repo write / private repo access)
export const GITHUB_MIN_SCOPE = 'read:user';

const GITHUB_USERNAME_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

export function sanitizeOAuthErrorMessage(raw: string | undefined): string {
  if (typeof raw !== 'string') return 'Authentication failed.';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Authentication failed.';
  return cleaned.length > 180 ? `${cleaned.slice(0, 177)}...` : cleaned;
}

export function generateSecureHexToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function createOAuthStateEntry(): {
  state: string;
  nonce: string;
  entry: PendingStateEntry;
} {
  const state = generateSecureHexToken();
  const nonce = generateSecureHexToken();
  return {
    state,
    nonce,
    entry: {
      nonceHash: sha256Hex(nonce),
      expiresAt: Date.now() + STATE_TTL_MS,
    },
  };
}

export function verifyOAuthNonceHash(
  entry: PendingStateEntry | null,
  cookieNonce: string | undefined,
): boolean {
  if (!entry || !isValidTokenFormat(cookieNonce)) return false;
  if (entry.expiresAt <= Date.now()) return false;
  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number; remaining: number } {
  const now = Date.now();
  if (rateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
    for (const [k, entry] of rateLimitBuckets.entries()) {
      if (entry.resetAt <= now) rateLimitBuckets.delete(k);
    }
    while (rateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
      const oldestKey = rateLimitBuckets.keys().next().value;
      if (!oldestKey) break;
      rateLimitBuckets.delete(oldestKey);
    }
  }

  const existing = rateLimitBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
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

export function getInFlightCollection(sessionId: string): Promise<GitHubActivityReport> | null {
  return inFlightCollections.get(sessionId) ?? null;
}

export function setInFlightCollection(
  sessionId: string,
  promise: Promise<GitHubActivityReport>,
): void {
  inFlightCollections.set(sessionId, promise);
}

export function clearInFlightCollection(sessionId: string): void {
  inFlightCollections.delete(sessionId);
}

export function getTargetUsername(): string {
  const raw = (process.env['GITHUB_TARGET_USERNAME'] || DEFAULT_TARGET_USERNAME).trim();
  return GITHUB_USERNAME_PATTERN.test(raw) ? raw : DEFAULT_TARGET_USERNAME;
}

export function isValidGitHubUsername(value: unknown): value is string {
  return typeof value === 'string' && GITHUB_USERNAME_PATTERN.test(value.trim());
}

export function getAppUrl(): string {
  const raw = (process.env['APP_URL'] || '').trim();
  if (raw) {
    return raw.replace(/\/+$/, '');
  }
  const vercelProdUrl = (process.env['VERCEL_PROJECT_PRODUCTION_URL'] || '').trim();
  if (vercelProdUrl) {
    const host = vercelProdUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return `https://${host}`;
  }
  return 'http://localhost:3000';
}

export function getExpectedOrigin(): string {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return originHeader === getExpectedOrigin();
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function isOAuthConfigured(): boolean {
  const clientId = (process.env['GITHUB_CLIENT_ID'] || '').trim();
  const clientSecret = (process.env['GITHUB_CLIENT_SECRET'] || '').trim();
  return clientId.length > 0 && clientSecret.length > 0;
}

export function getOAuthConfigStatus(): { configured: boolean; missingVars: string[] } {
  const missingVars: string[] = [];
  if (!(process.env['GITHUB_CLIENT_ID'] || '').trim()) {
    missingVars.push('GITHUB_CLIENT_ID');
  }
  if (!(process.env['GITHUB_CLIENT_SECRET'] || '').trim()) {
    missingVars.push('GITHUB_CLIENT_SECRET');
  }
  return {
    configured: missingVars.length === 0,
    missingVars,
  };
}

export function createOAuthState(): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const { state, nonce, entry } = createOAuthStateEntry();
  pendingStates.set(state, entry);
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): boolean {
  if (!isValidTokenFormat(incomingState)) return false;
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState); // Single-use CSRF defense (always consume on attempt)
  return verifyOAuthNonceHash(entry, cookieNonce);
}

export function createSession(params: {
  accessToken: string;
  grantedScope: string;
  user: GitHubAccountInfo;
}): string {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }

  const sessionId = generateSecureHexToken();
  sessions.set(sessionId, {
    accessToken: params.accessToken,
    grantedScope: params.grantedScope,
    user: params.user,
    expiresAt: now + SESSION_TTL_MS,
    lastActivityReport: null,
  });
  return sessionId;
}

export function getSession(sessionId: string | undefined): OAuthSessionEntry | null {
  if (!isValidTokenFormat(sessionId)) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function setSessionActivityReport(
  sessionId: string,
  report: GitHubActivityReport,
): void {
  const entry = getSession(sessionId);
  if (entry) {
    entry.lastActivityReport = report;
  }
}

export function deleteSession(sessionId: string | undefined): void {
  if (isValidTokenFormat(sessionId)) {
    sessions.delete(sessionId);
    inFlightCollections.delete(sessionId);
  }
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: sanitizeOAuthErrorMessage(errorMessage) };
  const safeJson = JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const heading = success ? 'GitHub Connected' : 'Connection Failed';
  const statusText = success
    ? 'Authentication successful. This window will close automatically.'
    : 'Authentication could not be completed. You can close this window and try again.';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${heading} — GitHub Rewind 2026</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: #03060e;
        color: #f2f6ff;
        font-family: system-ui, -apple-system, sans-serif;
        text-align: center;
        padding: 24px;
      }
      p { color: #9bb0d1; max-width: 360px; line-height: 1.5; font-size: 14px; }
    </style>
  </head>
  <body>
    <div>
      <h1 style="font-size:18px;margin:0 0 8px;">${heading}</h1>
      <p>${statusText}</p>
    </div>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}
