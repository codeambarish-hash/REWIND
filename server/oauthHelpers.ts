import crypto from 'node:crypto';
import type { GitHubAccountInfo, GitHubActivityReport } from './githubTypes.ts';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 2000;

interface PendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

export interface OAuthSessionEntry {
  accessToken: string;
  grantedScope: string;
  user: GitHubAccountInfo;
  expiresAt: number;
  lastActivityReport: GitHubActivityReport | null;
}

const globalStore = globalThis as typeof globalThis & {
  __ghRewindPendingStates?: Map<string, PendingStateEntry>;
  __ghRewindSessions?: Map<string, OAuthSessionEntry>;
};

const pendingStates = (globalStore.__ghRewindPendingStates ??= new Map<string, PendingStateEntry>());
const sessions = (globalStore.__ghRewindSessions ??= new Map<string, OAuthSessionEntry>());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';
export const DEFAULT_TARGET_USERNAME = 'codeambarish-hash';
// Strictly minimal read-only scope: public profile & public contribution history (no repo write / private repo access)
export const GITHUB_MIN_SCOPE = 'read:user';

const GITHUB_USERNAME_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

export function getTargetUsername(): string {
  const raw = (process.env['GITHUB_TARGET_USERNAME'] || DEFAULT_TARGET_USERNAME).trim();
  return GITHUB_USERNAME_PATTERN.test(raw) ? raw : DEFAULT_TARGET_USERNAME;
}

export function isValidGitHubUsername(value: unknown): value is string {
  return typeof value === 'string' && GITHUB_USERNAME_PATTERN.test(value.trim());
}

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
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

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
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

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): boolean {
  if (!incomingState || !cookieNonce) return false;
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState); // Single-use CSRF defense
  if (entry.expiresAt <= Date.now()) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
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

  const sessionId = crypto.randomBytes(32).toString('hex');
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
  if (!sessionId) return null;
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
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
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
