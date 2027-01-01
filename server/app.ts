import express from 'express';
import cookieParser from 'cookie-parser';
import {
  REPORTING_END_ISO,
  REPORTING_START_ISO,
  REPORTING_YEAR,
} from './dateUtils.ts';
import {
  GitHubAuthExpiredError,
  collectGitHub2026Activity,
  fetchAuthenticatedGitHubUser,
} from './githubClient.ts';
import {
  GITHUB_MIN_SCOPE,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  clearInFlightCollection,
  createOAuthStateEntry,
  generateSecureHexToken,
  getInFlightCollection,
  getOAuthConfigStatus,
  getRedirectUri,
  getTargetUsername,
  isAllowedRequestOrigin,
  isOAuthConfigured,
  isValidGitHubUsername,
  isValidTokenFormat,
  renderOAuthCallbackHtml,
  sanitizeOAuthErrorMessage,
  setInFlightCollection,
  verifyOAuthNonceHash,
} from './oauthHelpers.ts';
import {
  SESSION_TTL_SECONDS,
  STATE_TTL_SECONDS,
  SessionStoreError,
  resolveSessionStore,
  type SessionStore,
  type SessionStoreStatus,
} from './sessionStore.ts';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const TOKEN_EXCHANGE_TIMEOUT_MS = 12_000;

const SESSION_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function getReportingPeriodPayload() {
  return {
    year: REPORTING_YEAR,
    startIso: REPORTING_START_ISO,
    endIso: REPORTING_END_ISO,
    timezone: 'UTC' as const,
  };
}

function getClientIpKey(req: express.Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export interface CreateAppOptions {
  /** Optional injected store for deterministic unit/integration testing. */
  sessionStore?: SessionStore | null;
  sessionStoreStatus?: SessionStoreStatus;
  /** Optional override for token/GitHub collection handlers in integration tests. */
  collectActivity?: typeof collectGitHub2026Activity;
}

/**
 * Shared Express application factory used by BOTH:
 * - Local / single-instance Node.js server (`server.ts`)
 * - Vercel Serverless Function (`api/index.ts`)
 */
export function createApp(options: CreateAppOptions = {}): express.Express {
  const resolved =
    options.sessionStore !== undefined
      ? {
          store: options.sessionStore,
          status:
            options.sessionStoreStatus ??
            (options.sessionStore
              ? {
                  mode: options.sessionStore.mode,
                  configured: true,
                  missingVars: [],
                  error: null,
                }
              : {
                  mode: 'unconfigured' as const,
                  configured: false,
                  missingVars: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
                  error: 'Persistent session storage is not configured.',
                }),
        }
      : resolveSessionStore();

  const store = resolved.store;
  const storeStatus = resolved.status;
  const runCollect = options.collectActivity ?? collectGitHub2026Activity;

  const app = express();
  app.disable('x-powered-by');

  // Trust TLS-terminating reverse proxies (Vercel / Cloud Run / Nginx) so Secure cookies emit reliably
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());

  // Baseline security headers compatible with cross-origin iframe preview (no X-Frame-Options)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    const forwardedProto = req.headers['x-forwarded-proto'];
    const isHttps =
      req.secure ||
      (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim() === 'https');
    if (isHttps && (process.env['NODE_ENV'] === 'production' || process.env['VERCEL'] === '1')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Never cache dynamic auth, callback, or GitHub activity API responses
  app.use(['/api', '/auth/callback'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  function requireStore(res: express.Response): SessionStore | null {
    if (!store) {
      res.status(503).json({
        error:
          storeStatus.error ||
          'Persistent session storage is unavailable. Configure Upstash Redis credentials.',
        missingEnvVars: storeStatus.missingVars,
      });
      return null;
    }
    return store;
  }

  async function enforceRateLimit(
    activeStore: SessionStore,
    req: express.Request,
    res: express.Response,
    bucket: string,
    maxRequests: number,
    windowMs: number,
    subjectKey?: string,
  ): Promise<boolean> {
    const key = `${bucket}:${subjectKey || getClientIpKey(req)}`;
    const check = await activeStore.checkRateLimit(key, maxRequests, windowMs);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSeconds));
      res.status(429).json({
        error: `Too many requests. Please wait ${check.retryAfterSeconds} second${check.retryAfterSeconds === 1 ? '' : 's'} and try again.`,
      });
      return false;
    }
    return true;
  }

  // 0. Lightweight production readiness endpoint (no secrets, no session values)
  app.get('/api/health', (_req, res) => {
    const ready = Boolean(store);
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ok' : 'degraded',
      reportingYear: REPORTING_YEAR,
      timezone: 'UTC',
      sessionStore: {
        mode: storeStatus.mode,
        configured: storeStatus.configured,
      },
    });
  });

  // 1. Safe auth & config status endpoint (never exposes secrets, Redis creds, or GitHub tokens)
  app.get('/api/auth/status', async (req, res) => {
    const oauthConfig = getOAuthConfigStatus();
    const targetUsername = getTargetUsername();
    const missingEnvVars = Array.from(
      new Set([...oauthConfig.missingVars, ...storeStatus.missingVars]),
    );
    const fullyConfigured = oauthConfig.configured && storeStatus.configured && Boolean(store);

    const basePayload = {
      configured: fullyConfigured,
      missingEnvVars,
      requiredScope: GITHUB_MIN_SCOPE,
      callbackUrl: getRedirectUri('/auth/callback'),
      targetUsername,
      reportingPeriod: getReportingPeriodPayload(),
    };

    if (!store) {
      res.json({
        ...basePayload,
        connected: false,
        account: null,
        accountMatchesTarget: false,
        grantedScope: null,
        hasCollectedActivity: false,
      });
      return;
    }

    try {
      const allowed = await enforceRateLimit(store, req, res, 'auth_status', 120, 60_000);
      if (!allowed) return;

      const rawSid = req.cookies?.[SESSION_COOKIE_NAME] as unknown;
      const sid = isValidTokenFormat(rawSid) ? rawSid : undefined;
      const session = sid ? await store.getSession(sid) : null;

      res.json({
        ...basePayload,
        connected: Boolean(session),
        account: session ? session.user : null,
        accountMatchesTarget: session
          ? session.user.login.toLowerCase() === targetUsername.toLowerCase()
          : false,
        grantedScope: session ? session.grantedScope : null,
        hasCollectedActivity: Boolean(session?.lastActivityReport),
      });
    } catch (err) {
      const message = err instanceof SessionStoreError ? err.message : 'Session lookup failed.';
      console.error('Auth status session error:', message);
      res.status(503).json({
        ...basePayload,
        connected: false,
        account: null,
        accountMatchesTarget: false,
        grantedScope: null,
        hasCollectedActivity: false,
        error: 'Session storage is temporarily unavailable.',
      });
    }
  });

  // 2. Mint browser-bound CSRF state in persistent store + GitHub authorization URL
  app.get('/api/auth/url', async (req, res) => {
    const activeStore = requireStore(res);
    if (!activeStore) return;

    const oauthConfig = getOAuthConfigStatus();
    const clientId = (process.env['GITHUB_CLIENT_ID'] || '').trim();

    if (!oauthConfig.configured || !clientId) {
      res.status(503).json({
        configured: false,
        error: `GitHub OAuth is not configured yet. Set ${oauthConfig.missingVars.join(' and ')} in environment secrets.`,
        missingEnvVars: oauthConfig.missingVars,
        callbackUrl: getRedirectUri('/auth/callback'),
      });
      return;
    }

    try {
      const allowed = await enforceRateLimit(activeStore, req, res, 'auth_url', 20, 60_000);
      if (!allowed) return;

      const { state, nonce, entry } = createOAuthStateEntry();
      await activeStore.saveOAuthState(state, entry, STATE_TTL_SECONDS);

      res.cookie(STATE_COOKIE_NAME, nonce, {
        ...STATE_COOKIE_BASE,
        maxAge: STATE_TTL_SECONDS * 1000,
      });

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: getRedirectUri('/auth/callback'),
        scope: GITHUB_MIN_SCOPE,
        state,
        allow_signup: 'false',
      });

      res.json({
        url: `${GITHUB_AUTHORIZE_URL}?${params.toString()}`,
        scope: GITHUB_MIN_SCOPE,
      });
    } catch (err) {
      console.error(
        'OAuth URL creation error:',
        err instanceof SessionStoreError ? err.message : 'Unknown error',
      );
      res.status(503).json({
        error: 'Unable to initialize sign-in session. Please try again shortly.',
      });
    }
  });

  // 3. OAuth Callback Handler (register BOTH with and without trailing slash)
  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    if (!store) {
      // Avoid 502/503/504: AI Studio Nginx intercepts those with warmup.html
      res
        .status(500)
        .type('html')
        .send(
          renderOAuthCallbackHtml(false, 'Persistent session storage is not configured.'),
        );
      return;
    }

    try {
      const rl = await store.checkRateLimit(`auth_callback:${getClientIpKey(req)}`, 20, 60_000);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSeconds));
        res
          .status(429)
          .type('html')
          .send(renderOAuthCallbackHtml(false, 'Too many sign-in attempts. Please wait and retry.'));
        return;
      }

      const oauthError = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
      const oauthErrorDesc =
        typeof req.query['error_description'] === 'string'
          ? req.query['error_description']
          : undefined;
      const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
      const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
      const rawStateNonce = req.cookies?.[STATE_COOKIE_NAME] as unknown;
      const stateNonce = isValidTokenFormat(rawStateNonce) ? rawStateNonce : undefined;

      if (oauthError) {
        res
          .status(400)
          .type('html')
          .send(
            renderOAuthCallbackHtml(false, sanitizeOAuthErrorMessage(oauthErrorDesc || oauthError)),
          );
        return;
      }

      if (!code || code.length > 256 || !isValidTokenFormat(state)) {
        res
          .status(400)
          .type('html')
          .send(
            renderOAuthCallbackHtml(
              false,
              'Invalid or expired OAuth state. Please try connecting again.',
            ),
          );
        return;
      }

      // Atomic GETDEL prevents OAuth state replay across concurrent serverless instances
      const pendingEntry = await store.consumeOAuthStateAtomic(state);
      if (!verifyOAuthNonceHash(pendingEntry, stateNonce)) {
        res
          .status(400)
          .type('html')
          .send(
            renderOAuthCallbackHtml(
              false,
              'Invalid or expired OAuth state. Please try connecting again.',
            ),
          );
        return;
      }

      if (!isOAuthConfigured()) {
        res
          .status(500)
          .type('html')
          .send(renderOAuthCallbackHtml(false, 'Server OAuth credentials are not configured.'));
        return;
      }

      const controller = new AbortController();
      const timeoutTimer = setTimeout(() => controller.abort(), TOKEN_EXCHANGE_TIMEOUT_MS);

      try {
        const tokenResp = await fetch(GITHUB_TOKEN_URL, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'GitHub-Rewind-2026',
          },
          body: new URLSearchParams({
            client_id: (process.env['GITHUB_CLIENT_ID'] || '').trim(),
            client_secret: (process.env['GITHUB_CLIENT_SECRET'] || '').trim(),
            code,
            redirect_uri: getRedirectUri('/auth/callback'),
          }),
          signal: controller.signal,
        });

        const tokenData = (await tokenResp.json().catch(() => null)) as {
          access_token?: string;
          scope?: string;
          error?: string;
          error_description?: string;
        } | null;

        if (!tokenResp.ok || !tokenData?.access_token) {
          throw new Error(
            sanitizeOAuthErrorMessage(
              tokenData?.error_description || tokenData?.error || 'Token exchange failed',
            ),
          );
        }

        const { user, grantedScope } = await fetchAuthenticatedGitHubUser(tokenData.access_token);

        // Rotate session: remove any prior session bound to this browser cookie
        const prevSid = req.cookies?.[SESSION_COOKIE_NAME] as unknown;
        if (isValidTokenFormat(prevSid)) {
          await store.deleteSession(prevSid);
        }

        const sessionId = generateSecureHexToken();
        await store.saveSession(
          sessionId,
          {
            accessToken: tokenData.access_token,
            grantedScope: tokenData.scope || grantedScope || GITHUB_MIN_SCOPE,
            user,
            expiresAt: Date.now() + SESSION_TTL_SECONDS * 1000,
            lastActivityReport: null,
          },
          SESSION_TTL_SECONDS,
        );

        res.cookie(SESSION_COOKIE_NAME, sessionId, {
          ...SESSION_COOKIE_BASE,
          maxAge: SESSION_TTL_SECONDS * 1000,
        });
        res.type('html').send(renderOAuthCallbackHtml(true));
      } finally {
        clearTimeout(timeoutTimer);
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? 'GitHub token exchange timed out'
          : err instanceof Error
            ? err.message
            : 'Unknown error';
      console.error('GitHub OAuth callback error:', msg);
      // Avoid 502/503/504: AI Studio Nginx intercepts those with warmup.html
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'GitHub authentication exchange failed.'));
    }
  });

  // 4. Disconnect endpoint (strict Origin CSRF validation on SameSite=None cookie mutation)
  app.post('/api/auth/logout', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const activeStore = requireStore(res);
    if (!activeStore) return;

    try {
      const allowed = await enforceRateLimit(activeStore, req, res, 'auth_logout', 20, 60_000);
      if (!allowed) return;

      const rawSid = req.cookies?.[SESSION_COOKIE_NAME] as unknown;
      const sid = isValidTokenFormat(rawSid) ? rawSid : undefined;
      if (sid) {
        await activeStore.deleteSession(sid);
        clearInFlightCollection(sid);
      }
      res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_BASE);
      res.json({ ok: true, connected: false });
    } catch (err) {
      console.error(
        'Logout session error:',
        err instanceof SessionStoreError ? err.message : 'Unknown error',
      );
      res.status(503).json({ error: 'Unable to revoke session right now. Please try again.' });
    }
  });

  // 5. Protected: Trigger real 2026 GitHub activity collection for the configured target account
  app.post('/api/github/collect', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const activeStore = requireStore(res);
    if (!activeStore) return;

    const rawSid = req.cookies?.[SESSION_COOKIE_NAME] as unknown;
    const sid = isValidTokenFormat(rawSid) ? rawSid : undefined;

    let session;
    try {
      session = sid ? await activeStore.getSession(sid) : null;
    } catch (err) {
      console.error(
        'Collect session lookup error:',
        err instanceof SessionStoreError ? err.message : 'Unknown error',
      );
      res.status(503).json({ error: 'Session storage is temporarily unavailable.' });
      return;
    }

    if (!session || !sid) {
      res.status(401).json({ error: 'GitHub account is not connected.' });
      return;
    }

    try {
      const allowed = await enforceRateLimit(activeStore, req, res, 'github_collect', 6, 60_000, sid);
      if (!allowed) return;
    } catch (err) {
      console.error(
        'Collect rate-limit error:',
        err instanceof SessionStoreError ? err.message : 'Unknown error',
      );
      res.status(503).json({ error: 'Session storage is temporarily unavailable.' });
      return;
    }

    const targetUsername = getTargetUsername();
    const requested = req.body?.targetUsername;
    if (requested !== undefined && !isValidGitHubUsername(requested)) {
      res.status(400).json({ error: 'Invalid target GitHub username.' });
      return;
    }

    // Strictly permit only the configured project account or the authenticated user themselves
    let effectiveTarget = targetUsername;
    if (typeof requested === 'string') {
      const normalizedReq = requested.trim().toLowerCase();
      const matchesTarget = normalizedReq === targetUsername.toLowerCase();
      const matchesSelf = normalizedReq === session.user.login.toLowerCase();
      if (!matchesTarget && !matchesSelf) {
        res.status(403).json({
          error:
            'Activity collection is restricted to the configured account or your signed-in account.',
        });
        return;
      }
      effectiveTarget = requested.trim();
    }

    try {
      // Best-effort in-process coalescing for rapid duplicate triggers on the same warm instance
      let collectionPromise = getInFlightCollection(sid);
      if (!collectionPromise) {
        collectionPromise = runCollect({
          accessToken: session.accessToken,
          targetUsername: effectiveTarget,
          connectedUsername: session.user.login,
          grantedScope: session.grantedScope,
        }).finally(() => {
          clearInFlightCollection(sid);
        });
        setInFlightCollection(sid, collectionPromise);
      }

      const report = await collectionPromise;
      await activeStore.updateSessionActivityReport(sid, report);
      res.json({ report });
    } catch (err) {
      if (err instanceof GitHubAuthExpiredError) {
        await activeStore.deleteSession(sid).catch(() => undefined);
        res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_BASE);
        res.status(401).json({ error: err.message });
        return;
      }
      if (err instanceof SessionStoreError) {
        console.error('Collect session save error:', err.message);
        res.status(503).json({ error: 'Unable to persist collected activity report.' });
        return;
      }
      console.error(
        'GitHub collection error:',
        err instanceof Error ? err.message : 'Unknown error',
      );
      res.status(500).json({
        error: 'Unable to complete GitHub 2026 activity collection.',
      });
    }
  });

  // 6. Protected: Retrieve the latest validated 2026 activity report from persistent session store
  app.get('/api/github/activity', async (req, res) => {
    const activeStore = requireStore(res);
    if (!activeStore) return;

    const rawSid = req.cookies?.[SESSION_COOKIE_NAME] as unknown;
    const sid = isValidTokenFormat(rawSid) ? rawSid : undefined;

    try {
      const session = sid ? await activeStore.getSession(sid) : null;
      if (!session || !sid) {
        res.status(401).json({ error: 'GitHub account is not connected.' });
        return;
      }

      const allowed = await enforceRateLimit(
        activeStore,
        req,
        res,
        'github_activity',
        60,
        60_000,
        sid,
      );
      if (!allowed) return;

      if (!session.lastActivityReport) {
        res.json({
          report: null,
          status: 'not_collected',
        });
        return;
      }

      res.json({
        report: session.lastActivityReport,
        status: 'collected',
      });
    } catch (err) {
      console.error(
        'Activity fetch session error:',
        err instanceof SessionStoreError ? err.message : 'Unknown error',
      );
      res.status(503).json({ error: 'Session storage is temporarily unavailable.' });
    }
  });

  // Block unknown /api routes with clean JSON 404 instead of SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
