import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import { createApp } from './app.ts';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  createOAuthStateEntry,
  generateSecureHexToken,
  getAppUrl,
  verifyOAuthNonceHash,
} from './oauthHelpers.ts';
import {
  SessionStoreError,
  UpstashRedisSessionStore,
  resolveSessionStore,
  sha256Hex,
  type StoredSessionEntry,
} from './sessionStore.ts';
import type { GitHubAccountInfo, GitHubActivityReport } from './githubTypes.ts';

interface FakeRedisRecord {
  value: string;
  expiresAt: number | null;
}

/**
 * In-memory fake Upstash Redis REST backend implementing SET (EX), GET, DEL,
 * GETDEL (atomic single-use), EVAL (rate-limit Lua semantics), and PING.
 * Allows two separate UpstashRedisSessionStore instances to simulate two
 * independent serverless function instances sharing one Redis database.
 */
function createFakeUpstashBackend() {
  const records = new Map<string, FakeRedisRecord>();
  const recordedCommands: Array<Array<string | number>> = [];

  const getAlive = (key: string): FakeRedisRecord | null => {
    const rec = records.get(key);
    if (!rec) return null;
    if (rec.expiresAt !== null && rec.expiresAt <= Date.now()) {
      records.delete(key);
      return null;
    }
    return rec;
  };

  const fetchImpl: typeof fetch = async (_input, init) => {
    const command = JSON.parse(String(init?.body ?? '[]')) as Array<string | number>;
    recordedCommands.push(command);
    const op = String(command[0] ?? '').toUpperCase();

    let result: unknown = null;
    if (op === 'PING') {
      result = 'PONG';
    } else if (op === 'SET') {
      const key = String(command[1]);
      const value = String(command[2]);
      const exIdx = command.findIndex((part) => String(part).toUpperCase() === 'EX');
      const ttlSeconds = exIdx >= 0 ? Number(command[exIdx + 1]) : null;
      records.set(key, {
        value,
        expiresAt:
          ttlSeconds && Number.isFinite(ttlSeconds) ? Date.now() + ttlSeconds * 1000 : null,
      });
      result = 'OK';
    } else if (op === 'GET') {
      const rec = getAlive(String(command[1]));
      result = rec ? rec.value : null;
    } else if (op === 'GETDEL') {
      const key = String(command[1]);
      const rec = getAlive(key);
      records.delete(key);
      result = rec ? rec.value : null;
    } else if (op === 'DEL') {
      const key = String(command[1]);
      result = records.delete(key) ? 1 : 0;
    } else if (op === 'EVAL') {
      // Matches ATOMIC_RATE_LIMIT_LUA: KEYS[1]=command[3], ARGV[1]=windowMs=command[4]
      const key = String(command[3]);
      const windowMs = Number(command[4]);
      const existing = getAlive(key);
      const now = Date.now();
      let count = 1;
      let expiresAt = now + windowMs;
      if (existing) {
        count = Number(existing.value) + 1;
        expiresAt = existing.expiresAt ?? now + windowMs;
      }
      records.set(key, { value: String(count), expiresAt });
      result = [count, Math.max(1, expiresAt - now)];
    }

    return new Response(JSON.stringify({ result }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  return {
    records,
    recordedCommands,
    fetchImpl,
  };
}

const SAMPLE_USER: GitHubAccountInfo = {
  login: 'codeambarish-hash',
  name: 'Ambarish',
  avatarUrl: 'https://avatars.githubusercontent.com/u/42?v=4',
  profileUrl: 'https://github.com/codeambarish-hash',
  bio: 'Building things in 2026',
  company: null,
  location: null,
  blog: null,
  accountCreatedAt: '2024-01-01T00:00:00Z',
  publicRepos: 10,
  followers: 25,
  following: 12,
};

function makeSession(overrides: Partial<StoredSessionEntry> = {}): StoredSessionEntry {
  return {
    accessToken: 'gho_secret_token_should_never_leak',
    grantedScope: 'read:user',
    user: SAMPLE_USER,
    expiresAt: Date.now() + 60_000,
    lastActivityReport: null,
    ...overrides,
  };
}

async function withServer(
  app: ReturnType<typeof createApp>,
  fn: (baseUrl: string) => Promise<void>,
) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Failed to bind ephemeral server port.');
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('UpstashRedisSessionStore', () => {
  it('persists sessions across two separate serverless instances and hashes Redis keys', async () => {
    const fake = createFakeUpstashBackend();
    const instanceA = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'test-token-a',
      fetchImpl: fake.fetchImpl,
    });
    const instanceB = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'test-token-b',
      fetchImpl: fake.fetchImpl,
    });

    const sid = generateSecureHexToken();
    await instanceA.saveSession(sid, makeSession(), 3600);

    // Raw session ID must never appear as a Redis key
    const keys = Array.from(fake.records.keys());
    assert.equal(keys.length, 1);
    assert.equal(keys[0], `ghr:session:${sha256Hex(sid)}`);
    assert.equal(keys[0].includes(sid), false);

    // Instance B reads session saved by Instance A
    const loaded = await instanceB.getSession(sid);
    assert.ok(loaded);
    assert.equal(loaded.user.login, 'codeambarish-hash');
    assert.equal(loaded.grantedScope, 'read:user');

    // Logout on Instance B immediately invalidates Instance A
    await instanceB.deleteSession(sid);
    assert.equal(await instanceA.getSession(sid), null);
  });

  it('expires and deletes sessions whose expiresAt timestamp has passed', async () => {
    const fake = createFakeUpstashBackend();
    const store = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'test-token',
      fetchImpl: fake.fetchImpl,
    });

    const sid = generateSecureHexToken();
    await store.saveSession(sid, makeSession({ expiresAt: Date.now() - 1000 }), 60);

    const loaded = await store.getSession(sid);
    assert.equal(loaded, null);
    assert.equal(fake.records.size, 0);
  });

  it('enforces atomic single-use OAuth state consumption and prevents concurrent replay', async () => {
    const fake = createFakeUpstashBackend();
    const instanceA = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'test-token',
      fetchImpl: fake.fetchImpl,
    });
    const instanceB = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'test-token',
      fetchImpl: fake.fetchImpl,
    });

    const { state, nonce, entry } = createOAuthStateEntry();
    await instanceA.saveOAuthState(state, entry, 600);

    // Raw OAuth state must not appear in Redis keys
    assert.equal(fake.records.has(`ghr:state:${sha256Hex(state)}`), true);

    const [first, second] = await Promise.all([
      instanceA.consumeOAuthStateAtomic(state),
      instanceB.consumeOAuthStateAtomic(state),
    ]);

    const winners = [first, second].filter(Boolean);
    assert.equal(winners.length, 1);
    assert.equal(verifyOAuthNonceHash(winners[0], nonce), true);
    assert.equal(verifyOAuthNonceHash(winners[0], generateSecureHexToken()), false);

    // Subsequent replay always returns null
    assert.equal(await instanceA.consumeOAuthStateAtomic(state), null);
  });

  it('enforces atomic rate limiting across separate instances', async () => {
    const fake = createFakeUpstashBackend();
    const instanceA = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'test-token',
      fetchImpl: fake.fetchImpl,
    });
    const instanceB = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'test-token',
      fetchImpl: fake.fetchImpl,
    });

    const r1 = await instanceA.checkRateLimit('rl:test', 2, 60_000);
    const r2 = await instanceB.checkRateLimit('rl:test', 2, 60_000);
    const r3 = await instanceA.checkRateLimit('rl:test', 2, 60_000);

    assert.equal(r1.allowed, true);
    assert.equal(r1.remaining, 1);
    assert.equal(r2.allowed, true);
    assert.equal(r2.remaining, 0);
    assert.equal(r3.allowed, false);
    assert.equal(r3.remaining, 0);
    assert.ok(r3.retryAfterSeconds >= 1);
  });

  it('strips oversized activity reports (> 900 KB) instead of failing session writes', async () => {
    const fake = createFakeUpstashBackend();
    const store = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'test-token',
      fetchImpl: fake.fetchImpl,
    });

    const sid = generateSecureHexToken();
    const oversizedReport = {
      padding: 'x'.repeat(950_000),
    } as unknown as GitHubActivityReport;

    await store.saveSession(sid, makeSession({ lastActivityReport: oversizedReport }), 600);
    const loaded = await store.getSession(sid);
    assert.ok(loaded);
    assert.equal(loaded.lastActivityReport, null);
    assert.equal(loaded.user.login, 'codeambarish-hash');
  });

  it('rejects non-HTTPS URLs and surfaces sanitized SessionStoreError on Redis failures', async () => {
    assert.throws(
      () =>
        new UpstashRedisSessionStore({
          url: 'http://insecure.upstash.io',
          token: 'super-secret-token',
        }),
      (err) => err instanceof SessionStoreError && !err.message.includes('super-secret-token'),
    );

    const secretUrl = 'https://secret-host.upstash.io';
    const secretToken = 'secret-redis-bearer-token';

    const store500 = new UpstashRedisSessionStore({
      url: secretUrl,
      token: secretToken,
      fetchImpl: async () => new Response('Internal error', { status: 500 }),
    });
    await assert.rejects(
      () => store500.getSession(generateSecureHexToken()),
      (err) =>
        err instanceof SessionStoreError &&
        !err.message.includes(secretUrl) &&
        !err.message.includes(secretToken),
    );

    const storeErrPayload = new UpstashRedisSessionStore({
      url: secretUrl,
      token: secretToken,
      fetchImpl: async () =>
        new Response(JSON.stringify({ error: 'ERR secret details' }), { status: 200 }),
    });
    await assert.rejects(
      () => storeErrPayload.ping(),
      (err) => err instanceof SessionStoreError && !err.message.includes('secret details'),
    );

    const storeTimeout = new UpstashRedisSessionStore({
      url: secretUrl,
      token: secretToken,
      timeoutMs: 15,
      fetchImpl: async (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        }),
    });
    await assert.rejects(
      () => storeTimeout.getSession(generateSecureHexToken()),
      (err) => err instanceof SessionStoreError && err.message.includes('timed out'),
    );
  });
});

describe('resolveSessionStore fail-closed rules', () => {
  it('fails closed in production when Redis vars are missing', () => {
    const resolved = resolveSessionStore({ NODE_ENV: 'production' });
    assert.equal(resolved.store, null);
    assert.equal(resolved.status.mode, 'unconfigured');
    assert.equal(resolved.status.configured, false);
    assert.deepEqual(resolved.status.missingVars, [
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
    ]);
  });

  it('fails closed on Vercel even when NODE_ENV is not production', () => {
    const resolved = resolveSessionStore({ VERCEL: '1', NODE_ENV: 'development' });
    assert.equal(resolved.store, null);
    assert.equal(resolved.status.mode, 'unconfigured');
    assert.equal(resolved.status.configured, false);
  });

  it('fails closed when only one Upstash Redis env var is configured', () => {
    const onlyUrl = resolveSessionStore({
      NODE_ENV: 'development',
      UPSTASH_REDIS_REST_URL: 'https://example-redis.upstash.io',
    });
    assert.equal(onlyUrl.store, null);
    assert.deepEqual(onlyUrl.status.missingVars, ['UPSTASH_REDIS_REST_TOKEN']);

    const onlyToken = resolveSessionStore({
      NODE_ENV: 'development',
      UPSTASH_REDIS_REST_TOKEN: 'tok',
    });
    assert.equal(onlyToken.store, null);
    assert.deepEqual(onlyToken.status.missingVars, ['UPSTASH_REDIS_REST_URL']);
  });

  it('selects upstash-redis when both HTTPS URL and token are provided', () => {
    const resolved = resolveSessionStore({
      NODE_ENV: 'production',
      UPSTASH_REDIS_REST_URL: 'https://example-redis.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'tok',
    });
    assert.ok(resolved.store);
    assert.equal(resolved.status.mode, 'upstash-redis');
    assert.equal(resolved.status.configured, true);
  });
});

describe('createApp serverless integration tests', () => {
  it('returns 503 degraded on /api/health and fails closed when session store is unconfigured', async () => {
    const app = createApp({
      sessionStore: null,
      sessionStoreStatus: {
        mode: 'unconfigured',
        configured: false,
        missingVars: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
        error: 'Persistent session storage is required in production.',
      },
    });

    await withServer(app, async (baseUrl) => {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 503);
      const healthBody = (await healthRes.json()) as {
        status: string;
        sessionStore: { mode: string; configured: boolean };
      };
      assert.equal(healthBody.status, 'degraded');
      assert.equal(healthBody.sessionStore.mode, 'unconfigured');
      assert.equal(healthBody.sessionStore.configured, false);

      const actRes = await fetch(`${baseUrl}/api/github/activity`);
      assert.equal(actRes.status, 503);

      const cbRes = await fetch(`${baseUrl}/auth/callback?code=abc&state=${'a'.repeat(64)}`);
      assert.equal(cbRes.status, 500);
    });
  });

  it('persists sessions across two separate createApp instances, enforces auth/CSRF/state replay, and never leaks accessToken', async () => {
    const fake = createFakeUpstashBackend();
    const storeA = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'tok',
      fetchImpl: fake.fetchImpl,
    });
    const storeB = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'tok',
      fetchImpl: fake.fetchImpl,
    });

    const sid = generateSecureHexToken();
    await storeA.saveSession(sid, makeSession(), 3600);

    const prevAppUrl = process.env['APP_URL'];
    process.env['APP_URL'] = 'https://rewind.example.com';

    try {
      const appA = createApp({ sessionStore: storeA });
      const appB = createApp({ sessionStore: storeB });

      await withServer(appB, async (baseUrlB) => {
        // Health returns 200 with safe store metadata
        const health = await fetch(`${baseUrlB}/api/health`);
        assert.equal(health.status, 200);
        const healthJson = (await health.json()) as {
          status: string;
          sessionStore: { mode: string; configured: boolean };
        };
        assert.equal(healthJson.status, 'ok');
        assert.equal(healthJson.sessionStore.mode, 'upstash-redis');

        // Unauthenticated activity returns 401
        const unauth = await fetch(`${baseUrlB}/api/github/activity`);
        assert.equal(unauth.status, 401);

        // Cross-instance auth status sees session created on instance A and never exposes accessToken
        const statusRes = await fetch(`${baseUrlB}/api/auth/status`, {
          headers: { Cookie: `${SESSION_COOKIE_NAME}=${sid}` },
        });
        assert.equal(statusRes.status, 200);
        const statusText = await statusRes.text();
        assert.equal(statusText.includes('gho_secret_token_should_never_leak'), false);
        const statusJson = JSON.parse(statusText) as {
          connected: boolean;
          account: { login: string };
        };
        assert.equal(statusJson.connected, true);
        assert.equal(statusJson.account.login, 'codeambarish-hash');

        // POST without Origin is rejected with 403 CSRF guard
        const badOrigin = await fetch(`${baseUrlB}/api/auth/logout`, {
          method: 'POST',
          headers: { Cookie: `${SESSION_COOKIE_NAME}=${sid}` },
        });
        assert.equal(badOrigin.status, 403);

        // Invalid OAuth callback state returns 400 on both /auth/callback and /auth/callback/
        for (const path of ['/auth/callback', '/auth/callback/']) {
          const cbRes = await fetch(
            `${baseUrlB}${path}?code=testcode&state=${generateSecureHexToken()}`,
            { headers: { Cookie: `${STATE_COOKIE_NAME}=${generateSecureHexToken()}` } },
          );
          assert.equal(cbRes.status, 400);
        }

        // Valid Origin logout on instance B revokes session globally
        const logoutRes = await fetch(`${baseUrlB}/api/auth/logout`, {
          method: 'POST',
          headers: {
            Origin: 'https://rewind.example.com',
            Cookie: `${SESSION_COOKIE_NAME}=${sid}`,
          },
        });
        assert.equal(logoutRes.status, 200);
      });

      await withServer(appA, async (baseUrlA) => {
        // Instance A immediately sees revoked session
        const afterLogout = await fetch(`${baseUrlA}/api/github/activity`, {
          headers: { Cookie: `${SESSION_COOKIE_NAME}=${sid}` },
        });
        assert.equal(afterLogout.status, 401);
      });
    } finally {
      if (prevAppUrl === undefined) {
        delete process.env['APP_URL'];
      } else {
        process.env['APP_URL'] = prevAppUrl;
      }
    }
  });

  it('returns 503 when Redis is unreachable during authenticated API requests', async () => {
    const brokenStore = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'tok',
      fetchImpl: async () => new Response('down', { status: 500 }),
    });
    const app = createApp({ sessionStore: brokenStore });

    await withServer(app, async (baseUrl) => {
      const sid = generateSecureHexToken();
      const res = await fetch(`${baseUrl}/api/github/activity`, {
        headers: { Cookie: `${SESSION_COOKIE_NAME}=${sid}` },
      });
      assert.equal(res.status, 503);

      const statusRes = await fetch(`${baseUrl}/api/auth/status`, {
        headers: { Cookie: `${SESSION_COOKIE_NAME}=${sid}` },
      });
      assert.equal(statusRes.status, 503);
    });
  });

  it('returns JSON 404 for bare /api and prefers APP_URL over VERCEL_PROJECT_PRODUCTION_URL', async () => {
    const fake = createFakeUpstashBackend();
    const store = new UpstashRedisSessionStore({
      url: 'https://example-redis.upstash.io',
      token: 'tok',
      fetchImpl: fake.fetchImpl,
    });
    const app = createApp({ sessionStore: store });

    await withServer(app, async (baseUrl) => {
      const bareApi = await fetch(`${baseUrl}/api`);
      assert.equal(bareApi.status, 404);
      assert.match(bareApi.headers.get('content-type') || '', /application\/json/);
      const body = (await bareApi.json()) as { error?: string };
      assert.equal(body.error, 'API endpoint not found.');
    });

    const prevApp = process.env['APP_URL'];
    const prevVercel = process.env['VERCEL_PROJECT_PRODUCTION_URL'];
    try {
      delete process.env['APP_URL'];
      process.env['VERCEL_PROJECT_PRODUCTION_URL'] = 'github-rewind-2026.vercel.app';
      assert.equal(getAppUrl(), 'https://github-rewind-2026.vercel.app');

      process.env['APP_URL'] = 'https://rewind.custom.dev///';
      assert.equal(getAppUrl(), 'https://rewind.custom.dev');
    } finally {
      if (prevApp === undefined) delete process.env['APP_URL'];
      else process.env['APP_URL'] = prevApp;
      if (prevVercel === undefined) delete process.env['VERCEL_PROJECT_PRODUCTION_URL'];
      else process.env['VERCEL_PROJECT_PRODUCTION_URL'] = prevVercel;
    }
  });
});
