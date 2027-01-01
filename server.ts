import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  REPORTING_END_ISO,
  REPORTING_START_ISO,
  REPORTING_YEAR,
} from './server/dateUtils.ts';
import {
  collectGitHub2026Activity,
  fetchAuthenticatedGitHubUser,
} from './server/githubClient.ts';
import {
  GITHUB_MIN_SCOPE,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  createSession,
  deleteSession,
  getOAuthConfigStatus,
  getRedirectUri,
  getSession,
  getTargetUsername,
  isAllowedRequestOrigin,
  isOAuthConfigured,
  isValidGitHubUsername,
  renderOAuthCallbackHtml,
  setSessionActivityReport,
} from './server/oauthHelpers.ts';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';

const app = express();

// Required so Express emits Secure cookies behind the Nginx TLS-terminating reverse proxy
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));
app.use(cookieParser());

// Baseline security headers compatible with cross-origin iframe preview
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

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

// 1. Safe auth & config status endpoint (never exposes secrets or tokens)
app.get('/api/auth/status', (req, res) => {
  const config = getOAuthConfigStatus();
  const targetUsername = getTargetUsername();
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);

  res.json({
    configured: config.configured,
    missingEnvVars: config.missingVars,
    requiredScope: GITHUB_MIN_SCOPE,
    callbackUrl: getRedirectUri('/auth/callback'),
    targetUsername,
    reportingPeriod: getReportingPeriodPayload(),
    connected: Boolean(session),
    account: session ? session.user : null,
    accountMatchesTarget: session
      ? session.user.login.toLowerCase() === targetUsername.toLowerCase()
      : false,
    grantedScope: session ? session.grantedScope : null,
    hasCollectedActivity: Boolean(session?.lastActivityReport),
  });
});

// 2. Mint browser-bound CSRF state + GitHub authorization URL
app.get('/api/auth/url', (_req, res) => {
  const config = getOAuthConfigStatus();
  const clientId = (process.env['GITHUB_CLIENT_ID'] || '').trim();

  if (!config.configured || !clientId) {
    res.status(503).json({
      configured: false,
      error: `GitHub OAuth is not configured yet. Set ${config.missingVars.join(' and ')} in Settings > Secrets.`,
      missingEnvVars: config.missingVars,
      callbackUrl: getRedirectUri('/auth/callback'),
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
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
});

// 3. OAuth Callback Handler (register BOTH with and without trailing slash)
app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const oauthError = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const oauthErrorDesc =
    typeof req.query['error_description'] === 'string'
      ? req.query['error_description']
      : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (oauthError) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, oauthErrorDesc || oauthError));
    return;
  }

  if (!code || !consumeOAuthState(state, stateNonce)) {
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
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      scope?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const { user, grantedScope } = await fetchAuthenticatedGitHubUser(tokenData.access_token);

    const sessionId = createSession({
      accessToken: tokenData.access_token,
      grantedScope: tokenData.scope || grantedScope || GITHUB_MIN_SCOPE,
      user,
    });

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...SESSION_COOKIE_BASE,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('GitHub OAuth callback error:', err instanceof Error ? err.message : 'Unknown error');
    // Avoid 502/503/504: AI Studio Nginx intercepts those with warmup.html
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'GitHub authentication exchange failed.'));
  }
});

// 4. Disconnect endpoint (strict Origin CSRF validation on SameSite=None cookie mutation)
app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_BASE);
  res.json({ ok: true, connected: false });
});

// 5. Protected: Trigger real 2026 GitHub activity collection for the configured target account
app.post('/api/github/collect', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session || !sid) {
    res.status(401).json({ error: 'GitHub account is not connected.' });
    return;
  }

  const targetUsername = getTargetUsername();
  const requested = req.body?.targetUsername;
  if (requested !== undefined && !isValidGitHubUsername(requested)) {
    res.status(400).json({ error: 'Invalid target GitHub username.' });
    return;
  }

  // Only allow collecting activity for the configured project account or the connected user themselves
  const effectiveTarget =
    typeof requested === 'string' &&
    (requested.toLowerCase() === targetUsername.toLowerCase() ||
      requested.toLowerCase() === session.user.login.toLowerCase())
      ? requested
      : targetUsername;

  try {
    const report = await collectGitHub2026Activity({
      accessToken: session.accessToken,
      targetUsername: effectiveTarget,
      connectedUsername: session.user.login,
      grantedScope: session.grantedScope,
    });
    setSessionActivityReport(sid, report);
    res.json({ report });
  } catch (err) {
    console.error('GitHub collection error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({
      error: 'Unable to complete GitHub 2026 activity collection.',
    });
  }
});

// 6. Protected: Retrieve the latest validated Phase 2 activity report from server session
app.get('/api/github/activity', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session) {
    res.status(401).json({ error: 'GitHub account is not connected.' });
    return;
  }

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
});

// Block unknown /api routes with clean JSON 404 instead of SPA HTML
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`GitHub Rewind 2026 server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
