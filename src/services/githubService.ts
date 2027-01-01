import type {
  GitHubAccountInfo,
  GitHubActivityReport,
  ReportingPeriod,
} from '../../server/githubTypes';

export interface AuthStatusResponse {
  configured: boolean;
  missingEnvVars: string[];
  requiredScope: string;
  callbackUrl: string;
  targetUsername: string;
  reportingPeriod: ReportingPeriod;
  connected: boolean;
  account: GitHubAccountInfo | null;
  accountMatchesTarget: boolean;
  grantedScope: string | null;
  hasCollectedActivity: boolean;
}

export interface AuthUrlResponse {
  url?: string;
  scope?: string;
  configured?: boolean;
  error?: string;
  missingEnvVars?: string[];
  callbackUrl?: string;
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  const response = await fetch('/api/auth/status', {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error('Unable to check GitHub connection status.');
  }
  return (await response.json()) as AuthStatusResponse;
}

export async function requestGitHubAuthUrl(): Promise<AuthUrlResponse> {
  const response = await fetch('/api/auth/url', {
    credentials: 'include',
    cache: 'no-store',
  });
  const data = (await response.json()) as AuthUrlResponse;
  if (!response.ok) {
    throw new Error(data.error || 'GitHub OAuth is not available yet.');
  }
  return data;
}

export async function disconnectGitHub(): Promise<void> {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Failed to disconnect GitHub account.');
  }
}

export async function collect2026Activity(
  targetUsername?: string,
): Promise<GitHubActivityReport> {
  const response = await fetch('/api/github/collect', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(targetUsername ? { targetUsername } : {}),
  });
  const body = (await response.json().catch(() => ({}))) as {
    report?: GitHubActivityReport;
    error?: string;
  };
  if (!response.ok || !body.report) {
    throw new Error(body.error || 'Failed to collect 2026 GitHub activity.');
  }
  return body.report;
}

export async function fetchSavedActivityReport(): Promise<GitHubActivityReport | null> {
  const response = await fetch('/api/github/activity', {
    credentials: 'include',
    cache: 'no-store',
  });
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error('Unable to load saved activity report.');
  }
  const body = (await response.json()) as { report: GitHubActivityReport | null };
  return body.report ?? null;
}

export type { GitHubActivityReport };
