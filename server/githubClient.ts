import {
  REPORTING_END_DATE,
  REPORTING_END_ISO,
  REPORTING_START_DATE,
  REPORTING_START_ISO,
  REPORTING_START_MS,
  REPORTING_YEAR,
  parseUtcTimestamp,
} from './dateUtils.ts';
import {
  buildValidationReport,
  extractNextGitHubLink,
  normalizeContributionCalendarDays,
  normalizeIssues,
  normalizePublicEvents,
  normalizePullRequests,
  normalizeRepositoriesCreatedIn2026,
} from './githubNormalizer.ts';
import type {
  GitHubAccountInfo,
  GitHubActivityReport,
  PaginationMeta,
  RateLimitBucket,
  RateLimitInfo,
  RawPublicEventItem,
  RawRepoItem,
  RawSearchIssueItem,
  TrackedMetric,
} from './githubTypes.ts';

const GITHUB_API_ORIGIN = 'https://api.github.com';
const MAX_REST_PAGES = 10;
const MAX_SEARCH_PAGES = 10; // GitHub Search API caps at 1,000 results (10 * 100)
const REQUEST_TIMEOUT_MS = 12_000;

export class GitHubAuthExpiredError extends Error {
  constructor(message = 'Your GitHub session expired or was revoked. Please reconnect GitHub.') {
    super(message);
    this.name = 'GitHubAuthExpiredError';
  }
}

class GitHubApiError extends Error {
  status: number;
  isRateLimit: boolean;

  constructor(message: string, status: number, isRateLimit = false) {
    super(message);
    this.status = status;
    this.isRateLimit = isRateLimit;
  }
}

function createHeaders(accessToken: string): Record<string, string> {
  return {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'GitHub-Rewind-2026',
  };
}

function inferRateLimitResource(url: URL, headers: Headers): string {
  const headerResource = headers.get('x-ratelimit-resource')?.trim().toLowerCase();
  if (headerResource) return headerResource;
  if (url.pathname === '/graphql') return 'graphql';
  if (url.pathname.startsWith('/search/')) return 'search';
  return 'core';
}

function summarizeRateLimit(target: RateLimitInfo): void {
  const entries = Object.entries(target.byResource ?? {});
  if (entries.length === 0) return;

  let chosenResource: string | null = null;
  let chosenBucket: RateLimitBucket | null = null;
  let chosenRatio = Infinity;
  let anyLimited = false;

  for (const [resource, bucket] of entries) {
    if (bucket.rateLimited) anyLimited = true;
    const ratio =
      bucket.remaining !== null && bucket.limit !== null && bucket.limit > 0
        ? bucket.remaining / bucket.limit
        : bucket.remaining !== null
          ? bucket.remaining
          : Infinity;
    if (chosenBucket === null || ratio < chosenRatio) {
      chosenRatio = ratio;
      chosenResource = resource;
      chosenBucket = bucket;
    }
  }

  if (chosenBucket) {
    target.resource = chosenResource;
    target.limit = chosenBucket.limit;
    target.remaining = chosenBucket.remaining;
    target.resetAtIso = chosenBucket.resetAtIso;
  }
  target.rateLimited = anyLimited;
}

function updateRateLimitFromHeaders(
  target: RateLimitInfo,
  url: URL,
  headers: Headers,
  forceRateLimited = false,
): void {
  const resource = inferRateLimitResource(url, headers);
  const byResource = (target.byResource ??= {});
  const bucket: RateLimitBucket = byResource[resource] ?? {
    limit: null,
    remaining: null,
    resetAtIso: null,
    rateLimited: false,
  };

  const limitRaw = headers.get('x-ratelimit-limit');
  const remRaw = headers.get('x-ratelimit-remaining');
  const resetRaw = headers.get('x-ratelimit-reset');

  const limitVal = limitRaw && Number.isFinite(Number(limitRaw)) ? Number(limitRaw) : null;
  const remVal = remRaw && Number.isFinite(Number(remRaw)) ? Number(remRaw) : null;
  const resetIso =
    resetRaw && Number.isFinite(Number(resetRaw))
      ? new Date(Number(resetRaw) * 1000).toISOString()
      : null;

  if (limitVal !== null) {
    bucket.limit = limitVal;
  }
  // Keep lowest remaining value within the same reset window so concurrent responses don't regress it
  if (remVal !== null) {
    const sameWindow = bucket.resetAtIso === null || resetIso === null || bucket.resetAtIso === resetIso;
    if (!sameWindow || bucket.remaining === null || remVal <= bucket.remaining) {
      bucket.remaining = remVal;
      if (resetIso !== null) bucket.resetAtIso = resetIso;
    }
    if (remVal === 0) bucket.rateLimited = true;
  } else if (resetIso !== null) {
    bucket.resetAtIso = resetIso;
  }

  if (forceRateLimited) {
    bucket.rateLimited = true;
  }

  byResource[resource] = bucket;
  summarizeRateLimit(target);
}

const TRANSIENT_HTTP_STATUSES = new Set([502, 503, 504]);

function isTransientRetryable(method: string, status?: number, isRateLimit?: boolean): boolean {
  if (method !== 'GET' || isRateLimit) return false;
  if (status === undefined) return true;
  return TRANSIENT_HTTP_STATUSES.has(status);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchGitHubJson<T>(
  url: string,
  accessToken: string,
  rateLimit: RateLimitInfo,
  init?: RequestInit,
  maxRetries = 1,
): Promise<{ data: T; headers: Headers }> {
  // Enforce strict API origin allowlist
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'api.github.com') {
    throw new GitHubApiError('Refused outbound request to unexpected host.', 400);
  }

  const method = (init?.method || 'GET').toUpperCase();

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(parsed.toString(), {
        ...init,
        headers: {
          ...createHeaders(accessToken),
          ...(init?.headers ?? {}),
        },
        signal: controller.signal,
      });

      const remaining = response.headers.get('x-ratelimit-remaining');
      const retryAfter = response.headers.get('retry-after');
      let isRateLimited =
        response.status === 429 ||
        (response.status === 403 && (remaining === '0' || Boolean(retryAfter)));

      updateRateLimitFromHeaders(rateLimit, parsed, response.headers, isRateLimited);

      if (!response.ok) {
        let detail = `GitHub API returned HTTP ${response.status}`;
        try {
          const errBody = (await response.json()) as { message?: string };
          if (errBody?.message) detail = errBody.message;
        } catch {
          // Keep status message
        }
        if (
          !isRateLimited &&
          response.status === 403 &&
          /secondary rate limit|rate limit exceeded/i.test(detail)
        ) {
          isRateLimited = true;
          updateRateLimitFromHeaders(rateLimit, parsed, response.headers, true);
        }
        if (isRateLimited) {
          rateLimit.rateLimited = true;
          throw new GitHubApiError(`GitHub API rate limit reached: ${detail}`, response.status, true);
        }
        if (attempt < maxRetries && isTransientRetryable(method, response.status, false)) {
          await sleep(250 + Math.floor(Math.random() * 250));
          continue;
        }
        throw new GitHubApiError(detail, response.status, false);
      }

      const data = (await response.json()) as T;
      return { data, headers: response.headers };
    } catch (err) {
      if (err instanceof GitHubApiError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new GitHubApiError('GitHub API request timed out.', 504, false);
      }
      if (attempt < maxRetries && isTransientRetryable(method)) {
        await sleep(250 + Math.floor(Math.random() * 250));
        continue;
      }
      throw new GitHubApiError('Failed to reach GitHub API.', 500, false);
    } finally {
      clearTimeout(timer);
    }
  }

  throw new GitHubApiError('Failed to reach GitHub API.', 500, false);
}

interface RawGitHubUserPayload {
  login?: string;
  name?: string | null;
  avatar_url?: string | null;
  html_url?: string;
  bio?: string | null;
  public_repos?: number | null;
  followers?: number | null;
  following?: number | null;
  company?: string | null;
  location?: string | null;
  blog?: string | null;
  created_at?: string | null;
}

function mapGitHubUserProfile(data: RawGitHubUserPayload): GitHubAccountInfo {
  const login = data.login || '';
  return {
    login,
    name: data.name ?? null,
    avatarUrl: data.avatar_url ?? null,
    profileUrl: data.html_url || `https://github.com/${login}`,
    bio: typeof data.bio === 'string' ? data.bio.trim() || null : null,
    publicRepos:
      typeof data.public_repos === 'number' && Number.isFinite(data.public_repos)
        ? data.public_repos
        : null,
    followers:
      typeof data.followers === 'number' && Number.isFinite(data.followers) ? data.followers : null,
    following:
      typeof data.following === 'number' && Number.isFinite(data.following) ? data.following : null,
    company: typeof data.company === 'string' ? data.company.trim() || null : null,
    location: typeof data.location === 'string' ? data.location.trim() || null : null,
    blog: typeof data.blog === 'string' ? data.blog.trim() || null : null,
    accountCreatedAt: typeof data.created_at === 'string' ? data.created_at : null,
  };
}

export async function fetchAuthenticatedGitHubUser(
  accessToken: string,
): Promise<{ user: GitHubAccountInfo; grantedScope: string }> {
  const userRateLimit: RateLimitInfo = {
    limit: null,
    remaining: null,
    resetAtIso: null,
    rateLimited: false,
    resource: 'core',
    byResource: {},
  };
  const { data, headers } = await fetchGitHubJson<RawGitHubUserPayload>(
    `${GITHUB_API_ORIGIN}/user`,
    accessToken,
    userRateLimit,
  );

  if (!data?.login) {
    throw new GitHubApiError('Could not determine authenticated GitHub login.', 500);
  }

  return {
    user: mapGitHubUserProfile(data),
    grantedScope: headers.get('x-oauth-scopes') || 'read:user',
  };
}

async function fetchPaginatedArray<T>(
  initialUrl: string,
  endpointLabel: string,
  accessToken: string,
  rateLimit: RateLimitInfo,
  maxPages = MAX_REST_PAGES,
  shouldStopAfterPage?: (pageItems: T[]) => boolean,
): Promise<{ items: T[]; pagination: PaginationMeta; error: string | null }> {
  const items: T[] = [];
  let nextUrl: string | null = initialUrl;
  let pagesFetched = 0;
  let truncatedReason: string | null = null;
  let error: string | null = null;
  let stoppedEarlyAtBoundary = false;

  while (nextUrl && pagesFetched < maxPages) {
    try {
      const { data, headers } = await fetchGitHubJson<T[]>(nextUrl, accessToken, rateLimit);
      pagesFetched += 1;
      const batch = Array.isArray(data) ? data : [];
      items.push(...batch);
      if (shouldStopAfterPage && batch.length > 0 && shouldStopAfterPage(batch)) {
        stoppedEarlyAtBoundary = true;
        nextUrl = null;
        break;
      }
      nextUrl = extractNextGitHubLink(headers.get('link'));
    } catch (err) {
      error = err instanceof Error ? err.message : `Failed to fetch ${endpointLabel}`;
      break;
    }
  }

  if (nextUrl && !error && !stoppedEarlyAtBoundary) {
    truncatedReason = `Reached pagination safety cap (${maxPages} pages).`;
  }

  return {
    items,
    pagination: {
      endpoint: endpointLabel,
      pagesFetched,
      itemsFetched: items.length,
      completed: !nextUrl && !error,
      truncatedReason: error ?? truncatedReason,
    },
    error,
  };
}

async function fetchSearchIssuesPaginated(
  query: string,
  endpointLabel: string,
  accessToken: string,
  rateLimit: RateLimitInfo,
): Promise<{
  items: RawSearchIssueItem[];
  totalCount: number | null;
  incompleteResults: boolean;
  pagination: PaginationMeta;
  error: string | null;
}> {
  const items: RawSearchIssueItem[] = [];
  let totalCount: number | null = null;
  let incompleteResults = false;
  let pagesFetched = 0;
  let truncatedReason: string | null = null;
  let error: string | null = null;

  for (let page = 1; page <= MAX_SEARCH_PAGES; page += 1) {
    const params = new URLSearchParams({
      q: query,
      per_page: '100',
      page: String(page),
      sort: 'created',
      order: 'desc',
    });

    try {
      const { data } = await fetchGitHubJson<{
        total_count?: number;
        incomplete_results?: boolean;
        items?: RawSearchIssueItem[];
      }>(`${GITHUB_API_ORIGIN}/search/issues?${params.toString()}`, accessToken, rateLimit);

      pagesFetched += 1;
      if (typeof data.total_count === 'number') totalCount = data.total_count;
      if (data.incomplete_results) incompleteResults = true;

      const batch = Array.isArray(data.items) ? data.items : [];
      items.push(...batch);

      if (batch.length < 100 || (totalCount !== null && items.length >= totalCount)) {
        break;
      }

      if (page === MAX_SEARCH_PAGES) {
        truncatedReason = 'GitHub Search API caps results at 1,000 items.';
      }
    } catch (err) {
      error = err instanceof Error ? err.message : `Failed to query ${endpointLabel}`;
      break;
    }
  }

  const completed =
    !error &&
    !incompleteResults &&
    !truncatedReason &&
    (totalCount === null || items.length >= totalCount);

  return {
    items,
    totalCount,
    incompleteResults,
    pagination: {
      endpoint: endpointLabel,
      pagesFetched,
      itemsFetched: items.length,
      completed,
      truncatedReason:
        error ??
        (incompleteResults ? 'GitHub flagged search results as incomplete.' : truncatedReason),
    },
    error,
  };
}

interface GraphQLContributionsData {
  data?: {
    user?: {
      contributionsCollection?: {
        totalCommitContributions?: number;
        totalPullRequestContributions?: number;
        totalPullRequestReviewContributions?: number;
        totalIssueContributions?: number;
        restrictedContributionsCount?: number;
        contributionCalendar?: {
          totalContributions?: number;
          weeks?: Array<{
            contributionDays?: Array<{
              date?: string;
              contributionCount?: number;
              weekday?: number;
              contributionLevel?: string;
              color?: string;
            }>;
          }>;
        };
      };
    } | null;
  };
  errors?: Array<{ message?: string }>;
}

const CONTRIBUTIONS_GRAPHQL_QUERY = `
  query RewindContributions2026($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalPullRequestReviewContributions
        totalIssueContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              weekday
              contributionLevel
              color
            }
          }
        }
      }
    }
  }
`;

function unavailableMetric(source: string, note: string): TrackedMetric<number> {
  return { availability: 'unavailable', value: null, source, note };
}

/**
 * Collects, normalizes, filters, deduplicates, and validates real 2026 GitHub activity.
 * Never fabricates numbers when an endpoint fails or lacks permissions.
 */
export async function collectGitHub2026Activity(params: {
  accessToken: string;
  targetUsername: string;
  connectedUsername: string;
  grantedScope: string;
}): Promise<GitHubActivityReport> {
  const { accessToken, targetUsername, connectedUsername, grantedScope } = params;
  const warnings: string[] = [];
  const errors: string[] = [];
  const pagination: PaginationMeta[] = [];
  const rateLimit: RateLimitInfo = {
    limit: null,
    remaining: null,
    resetAtIso: null,
    rateLimited: false,
    resource: null,
    byResource: {},
  };

  let invalidDateRecordsDropped = 0;
  let outOfRangeRecordsDropped = 0;
  let duplicatesRemoved = 0;
  let missingFieldRecords = 0;

  // 1. GraphQL authoritative 2026 contributionsCollection (public contributions with read:user)
  let commitsMetric: TrackedMetric<number> = unavailableMetric(
    'GitHub GraphQL contributionsCollection',
    'Not retrieved yet.',
  );
  let reviewsMetric: TrackedMetric<number> = unavailableMetric(
    'GitHub GraphQL contributionsCollection',
    'Not retrieved yet.',
  );
  let calendarDaysMetric: TrackedMetric<number> = unavailableMetric(
    'GitHub GraphQL contributionCalendar',
    'Not retrieved yet.',
  );
  let calendarTotalMetric: TrackedMetric<number> = unavailableMetric(
    'GitHub GraphQL contributionCalendar',
    'Not retrieved yet.',
  );
  let calendarDays: ReturnType<typeof normalizeContributionCalendarDays>['items'] = [];
  let restrictedExcluded = true;

  try {
    const { data } = await fetchGitHubJson<GraphQLContributionsData>(
      `${GITHUB_API_ORIGIN}/graphql`,
      accessToken,
      rateLimit,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: CONTRIBUTIONS_GRAPHQL_QUERY,
          variables: {
            login: targetUsername,
            from: REPORTING_START_ISO,
            to: REPORTING_END_ISO,
          },
        }),
      },
    );

    const hasGraphQLErrors = Boolean(data.errors?.length);
    if (hasGraphQLErrors) {
      const msg = data.errors!.map((e) => e.message).filter(Boolean).join('; ');
      warnings.push(`GraphQL contribution query returned warnings: ${msg}`);
    }
    const gqlAvailability = hasGraphQLErrors ? ('partial' as const) : ('available' as const);

    const col = data.data?.user?.contributionsCollection;
    if (!col) {
      const note = 'Contribution collection unavailable for this user or token scope.';
      errors.push(note);
      commitsMetric = unavailableMetric('GitHub GraphQL contributionsCollection', note);
      reviewsMetric = unavailableMetric('GitHub GraphQL contributionsCollection', note);
      calendarDaysMetric = unavailableMetric('GitHub GraphQL contributionCalendar', note);
      calendarTotalMetric = unavailableMetric('GitHub GraphQL contributionCalendar', note);
    } else {
      commitsMetric =
        typeof col.totalCommitContributions === 'number'
          ? {
              availability: gqlAvailability,
              value: col.totalCommitContributions,
              source: 'GitHub GraphQL contributionsCollection (public)',
              note:
                col.restrictedContributionsCount && col.restrictedContributionsCount > 0
                  ? `${col.restrictedContributionsCount} restricted/private contributions excluded (read:user scope).`
                  : hasGraphQLErrors
                    ? 'GraphQL returned partial warnings alongside this count.'
                    : 'Public commit contributions counted strictly in UTC 2026.',
            }
          : unavailableMetric('GitHub GraphQL contributionsCollection', 'Field missing.');

      reviewsMetric =
        typeof col.totalPullRequestReviewContributions === 'number'
          ? {
              availability: gqlAvailability,
              value: col.totalPullRequestReviewContributions,
              source: 'GitHub GraphQL contributionsCollection (public)',
              note: hasGraphQLErrors
                ? 'GraphQL returned partial warnings alongside this count.'
                : 'Public pull request reviews submitted inside 2026 UTC.',
            }
          : unavailableMetric('GitHub GraphQL contributionsCollection', 'Field missing.');

      restrictedExcluded = Boolean(col.restrictedContributionsCount && col.restrictedContributionsCount > 0);

      const rawCalendarDays =
        col.contributionCalendar?.weeks?.flatMap((w) => w.contributionDays ?? []) ?? [];
      const normCal = normalizeContributionCalendarDays(rawCalendarDays);
      calendarDays = normCal.items;
      invalidDateRecordsDropped += normCal.invalidDateDropped;
      outOfRangeRecordsDropped += normCal.outOfRangeDropped;
      duplicatesRemoved += normCal.duplicatesRemoved;
      missingFieldRecords += normCal.missingFieldRecords;

      calendarDaysMetric = {
        availability: calendarDays.length > 0 ? gqlAvailability : 'unavailable',
        value: calendarDays.length > 0 ? calendarDays.length : null,
        source: 'GitHub GraphQL contributionCalendar',
        note: 'Calendar days strictly filtered to 2026-01-01..2026-12-31.',
      };

      const filteredCalendarSum = calendarDays.reduce((sum, d) => sum + d.count, 0);
      calendarTotalMetric = {
        availability: calendarDays.length > 0 ? gqlAvailability : 'unavailable',
        value: calendarDays.length > 0 ? filteredCalendarSum : null,
        source: 'GitHub GraphQL contributionCalendar',
        note: restrictedExcluded
          ? `Sum of validated 2026 calendar days (note: ${col.restrictedContributionsCount} restricted/private contribution(s) reported separately by GitHub).`
          : 'Sum derived directly from validated 2026 calendar days (not added to individual event counts).',
      };
    }
  } catch (err) {
    if (err instanceof GitHubApiError && err.status === 401) {
      throw new GitHubAuthExpiredError();
    }
    const msg = err instanceof Error ? err.message : 'GraphQL contributions request failed.';
    errors.push(msg);
    commitsMetric = unavailableMetric('GitHub GraphQL contributionsCollection', msg);
    reviewsMetric = unavailableMetric('GitHub GraphQL contributionsCollection', msg);
    calendarDaysMetric = unavailableMetric('GitHub GraphQL contributionCalendar', msg);
    calendarTotalMetric = unavailableMetric('GitHub GraphQL contributionCalendar', msg);
  }

  // 2. Owner PRs opened & merged strictly inside 2026 UTC
  const dateRange = `${REPORTING_START_DATE}..${REPORTING_END_DATE}`;
  const [prOpenedRes, prMergedRes, issuesOpenedRes, issuesClosedRes] = await Promise.all([
    fetchSearchIssuesPaginated(
      `author:${targetUsername} is:pr created:${dateRange} is:public`,
      'GET /search/issues (owner PRs opened)',
      accessToken,
      rateLimit,
    ),
    fetchSearchIssuesPaginated(
      `author:${targetUsername} is:pr merged:${dateRange} is:public`,
      'GET /search/issues (owner PRs merged)',
      accessToken,
      rateLimit,
    ),
    fetchSearchIssuesPaginated(
      `author:${targetUsername} is:issue created:${dateRange} is:public`,
      'GET /search/issues (owner issues opened)',
      accessToken,
      rateLimit,
    ),
    fetchSearchIssuesPaginated(
      `author:${targetUsername} is:issue closed:${dateRange} is:public`,
      'GET /search/issues (owner issues closed)',
      accessToken,
      rateLimit,
    ),
  ]);

  pagination.push(
    prOpenedRes.pagination,
    prMergedRes.pagination,
    issuesOpenedRes.pagination,
    issuesClosedRes.pagination,
  );

  for (const res of [prOpenedRes, prMergedRes, issuesOpenedRes, issuesClosedRes]) {
    if (res.error) errors.push(`${res.pagination.endpoint}: ${res.error}`);
  }

  const normPrOpened = normalizePullRequests(prOpenedRes.items, targetUsername, 'created_at');
  const normPrMerged = normalizePullRequests(prMergedRes.items, targetUsername, 'merged_at');
  const normIssuesOpened = normalizeIssues(issuesOpenedRes.items, targetUsername, 'created_at');
  const normIssuesClosed = normalizeIssues(issuesClosedRes.items, targetUsername, 'closed_at');

  for (const n of [normPrOpened, normPrMerged, normIssuesOpened, normIssuesClosed]) {
    invalidDateRecordsDropped += n.invalidDateDropped;
    outOfRangeRecordsDropped += n.outOfRangeDropped;
    duplicatesRemoved += n.duplicatesRemoved;
    missingFieldRecords += n.missingFieldRecords;
  }

  // Defensive ownership filter so unexpected API rows never cross-contaminate owner vs received buckets
  const ownerPrOpenedItems = normPrOpened.items.filter((pr) => pr.isOwnerAuthored);
  const ownerPrMergedItems = normPrMerged.items.filter((pr) => pr.isOwnerAuthored);
  const ownerIssuesOpenedItems = normIssuesOpened.items.filter((i) => i.isOwnerAuthored);
  const ownerIssuesClosedItems = normIssuesClosed.items.filter((i) => i.isOwnerAuthored);

  // Merge unique owner PR list (prefer keeping mergedAt populated when a PR appears in both queries)
  const ownerPrMap = new Map<string, (typeof ownerPrOpenedItems)[number]>();
  for (const pr of [...ownerPrOpenedItems, ...ownerPrMergedItems]) {
    const key = pr.url || pr.id;
    const prev = ownerPrMap.get(key);
    if (prev) {
      duplicatesRemoved += 1;
      ownerPrMap.set(key, {
        ...prev,
        mergedAt: prev.mergedAt ?? pr.mergedAt,
        closedAt: prev.closedAt ?? pr.closedAt,
      });
    } else {
      ownerPrMap.set(key, pr);
    }
  }

  const ownerIssueMap = new Map<string, (typeof ownerIssuesOpenedItems)[number]>();
  for (const issue of [...ownerIssuesOpenedItems, ...ownerIssuesClosedItems]) {
    const key = issue.url || issue.id;
    const prev = ownerIssueMap.get(key);
    if (prev) {
      duplicatesRemoved += 1;
      ownerIssueMap.set(key, {
        ...prev,
        closedAt: prev.closedAt ?? issue.closedAt,
      });
    } else {
      ownerIssueMap.set(key, issue);
    }
  }

  const pullRequestsOpenedMetric: TrackedMetric<number> = prOpenedRes.error
    ? unavailableMetric('GitHub REST Search API', prOpenedRes.error)
    : {
        availability: prOpenedRes.pagination.completed ? 'available' : 'partial',
        value: ownerPrOpenedItems.length,
        source: 'GitHub REST Search API (public PRs created in 2026)',
        note: prOpenedRes.pagination.truncatedReason,
      };

  const pullRequestsMergedMetric: TrackedMetric<number> = prMergedRes.error
    ? unavailableMetric('GitHub REST Search API', prMergedRes.error)
    : {
        availability: prMergedRes.pagination.completed ? 'available' : 'partial',
        value: ownerPrMergedItems.length,
        source: 'GitHub REST Search API (public PRs merged in 2026)',
        note: prMergedRes.pagination.truncatedReason,
      };

  const issuesOpenedMetric: TrackedMetric<number> = issuesOpenedRes.error
    ? unavailableMetric('GitHub REST Search API', issuesOpenedRes.error)
    : {
        availability: issuesOpenedRes.pagination.completed ? 'available' : 'partial',
        value: ownerIssuesOpenedItems.length,
        source: 'GitHub REST Search API (public issues opened in 2026)',
        note: issuesOpenedRes.pagination.truncatedReason,
      };

  const issuesClosedMetric: TrackedMetric<number> = issuesClosedRes.error
    ? unavailableMetric('GitHub REST Search API', issuesClosedRes.error)
    : {
        availability: issuesClosedRes.pagination.completed ? 'available' : 'partial',
        value: ownerIssuesClosedItems.length,
        source: 'GitHub REST Search API (public issues closed in 2026)',
        note: issuesClosedRes.pagination.truncatedReason,
      };

  // 3. External contributions RECEIVED by owner's public repositories (never counted as owner's own!)
  const [extPrRes, extIssueRes] = await Promise.all([
    fetchSearchIssuesPaginated(
      `user:${targetUsername} -author:${targetUsername} is:pr created:${dateRange} is:public`,
      'GET /search/issues (external PRs received)',
      accessToken,
      rateLimit,
    ),
    fetchSearchIssuesPaginated(
      `user:${targetUsername} -author:${targetUsername} is:issue created:${dateRange} is:public`,
      'GET /search/issues (external issues received)',
      accessToken,
      rateLimit,
    ),
  ]);
  pagination.push(extPrRes.pagination, extIssueRes.pagination);

  if (extPrRes.error) errors.push(`${extPrRes.pagination.endpoint}: ${extPrRes.error}`);
  if (extIssueRes.error) errors.push(`${extIssueRes.pagination.endpoint}: ${extIssueRes.error}`);

  const normExtPr = normalizePullRequests(extPrRes.items, targetUsername, 'created_at');
  const normExtIssue = normalizeIssues(extIssueRes.items, targetUsername, 'created_at');
  for (const n of [normExtPr, normExtIssue]) {
    invalidDateRecordsDropped += n.invalidDateDropped;
    outOfRangeRecordsDropped += n.outOfRangeDropped;
    duplicatesRemoved += n.duplicatesRemoved;
    missingFieldRecords += n.missingFieldRecords;
  }

  const externalPrItems = normExtPr.items.filter((pr) => pr.isExternalToOwnerRepo);
  const externalIssueItems = normExtIssue.items.filter((i) => i.isExternalToOwnerRepo);

  // 4. Repositories created specifically in 2026 UTC (never reporting lifetime repo counts as 2026)
  // Results are sorted created desc, so once an entire page predates 2026-01-01 we can stop cleanly.
  const reposRes = await fetchPaginatedArray<RawRepoItem>(
    `${GITHUB_API_ORIGIN}/users/${encodeURIComponent(targetUsername)}/repos?type=owner&sort=created&direction=desc&per_page=100`,
    'GET /users/:username/repos',
    accessToken,
    rateLimit,
    MAX_REST_PAGES,
    (pageItems) =>
      pageItems.every((repo) => {
        const ms = parseUtcTimestamp(repo.created_at);
        return ms !== null && ms < REPORTING_START_MS;
      }),
  );
  pagination.push(reposRes.pagination);
  if (reposRes.error) errors.push(`${reposRes.pagination.endpoint}: ${reposRes.error}`);

  const normRepos = normalizeRepositoriesCreatedIn2026(reposRes.items);
  invalidDateRecordsDropped += normRepos.invalidDateDropped;
  outOfRangeRecordsDropped += normRepos.outOfRangeDropped;
  duplicatesRemoved += normRepos.duplicatesRemoved;
  missingFieldRecords += normRepos.missingFieldRecords;

  const reposCreatedMetric: TrackedMetric<number> = reposRes.error
    ? unavailableMetric('GitHub REST Repositories API', reposRes.error)
    : {
        availability: reposRes.pagination.completed ? 'available' : 'partial',
        value: normRepos.items.length,
        source: 'GitHub REST Repositories API (public repos created in 2026)',
        note: reposRes.pagination.truncatedReason ?? 'Lifetime stars, forks, and pre-2026 repositories are excluded.',
      };

  // 4b. Current profile snapshot for targetUsername (kept explicitly separate from 2026 stats)
  let targetProfile: GitHubAccountInfo | null = null;
  try {
    const profileRes = await fetchGitHubJson<RawGitHubUserPayload>(
      `${GITHUB_API_ORIGIN}/users/${encodeURIComponent(targetUsername)}`,
      accessToken,
      rateLimit,
    );
    if (profileRes.data?.login) {
      targetProfile = mapGitHubUserProfile(profileRes.data);
    }
  } catch (err) {
    warnings.push(
      `Current profile snapshot unavailable: ${err instanceof Error ? err.message : 'request failed'}.`,
    );
  }

  // 4c. Bounded repository language byte breakdown for up to 12 public 2026 repos
  const MAX_LANG_REPOS = 12;
  const public2026Repos = normRepos.items.filter((r) => !r.isPrivate && r.fullName.includes('/'));
  const coreBucket = rateLimit.byResource?.['core'];
  const coreRemaining = coreBucket?.remaining;
  if (
    public2026Repos.length > 0 &&
    !coreBucket?.rateLimited &&
    (coreRemaining === undefined || coreRemaining === null || coreRemaining > 30)
  ) {
    const langTargets = public2026Repos.slice(0, MAX_LANG_REPOS);
    await Promise.all(
      langTargets.map(async (repo) => {
        const [owner, name] = repo.fullName.split('/');
        if (!owner || !name) return;
        try {
          const langRes = await fetchGitHubJson<Record<string, number>>(
            `${GITHUB_API_ORIGIN}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/languages`,
            accessToken,
            rateLimit,
          );
          if (langRes.data && typeof langRes.data === 'object' && !Array.isArray(langRes.data)) {
            const clean: Record<string, number> = {};
            for (const [lang, bytes] of Object.entries(langRes.data)) {
              if (typeof bytes === 'number' && Number.isFinite(bytes) && bytes > 0) {
                clean[lang] = Math.floor(bytes);
              }
            }
            if (Object.keys(clean).length > 0) {
              repo.languages = clean;
            }
          }
        } catch {
          // Gracefully fall back to primaryLanguage when individual repo language lookup fails
        }
      }),
    );
    if (public2026Repos.length > MAX_LANG_REPOS) {
      warnings.push(
        `Repository language byte breakdown fetched for the ${MAX_LANG_REPOS} most recent public 2026 repositories.`,
      );
    }
  }

  // 5. Public Events API — separated into non-contribution events (subject to GitHub 90-day / 300-event ceiling)
  const eventsRes = await fetchPaginatedArray<RawPublicEventItem>(
    `${GITHUB_API_ORIGIN}/users/${encodeURIComponent(targetUsername)}/events/public?per_page=100`,
    'GET /users/:username/events/public',
    accessToken,
    rateLimit,
    3,
  );
  pagination.push(eventsRes.pagination);
  if (eventsRes.error) errors.push(`${eventsRes.pagination.endpoint}: ${eventsRes.error}`);

  const normEvents = normalizePublicEvents(eventsRes.items);
  invalidDateRecordsDropped += normEvents.invalidDateDropped;
  outOfRangeRecordsDropped += normEvents.outOfRangeDropped;
  duplicatesRemoved += normEvents.duplicatesRemoved;
  missingFieldRecords += normEvents.missingFieldRecords;

  warnings.push(
    'GitHub Events API retains only recent public events (typically up to 90 days / 300 events), so non-contribution events are marked partial.',
  );

  const reportBase = {
    ownerContributions: {
      commits: commitsMetric,
      pullRequestsOpened: pullRequestsOpenedMetric,
      pullRequestsMerged: pullRequestsMergedMetric,
      issuesOpened: issuesOpenedMetric,
      issuesClosed: issuesClosedMetric,
      codeReviewsSubmitted: reviewsMetric,
      repositoriesCreated: reposCreatedMetric,
      contributionCalendarDays: calendarDaysMetric,
      calendarTotalContributions: calendarTotalMetric,
      totalRestrictedContributionsExcluded: restrictedExcluded,
      pullRequests: Array.from(ownerPrMap.values()),
      issues: Array.from(ownerIssueMap.values()),
      repositories: normRepos.items,
      calendarDays,
    },
    repositoryReceivedActivity: {
      externalPullRequestsOpened: (extPrRes.error
        ? unavailableMetric('GitHub REST Search API', extPrRes.error)
        : {
            availability: extPrRes.pagination.completed ? 'available' : 'partial',
            value: externalPrItems.length,
            source: 'GitHub REST Search API (external PRs received on public repos)',
            note: 'Excluded from owner contribution counts to prevent double-counting.',
          }) satisfies TrackedMetric<number>,
      externalIssuesOpened: (extIssueRes.error
        ? unavailableMetric('GitHub REST Search API', extIssueRes.error)
        : {
            availability: extIssueRes.pagination.completed ? 'available' : 'partial',
            value: externalIssueItems.length,
            source: 'GitHub REST Search API (external issues received on public repos)',
            note: 'Excluded from owner contribution counts to prevent double-counting.',
          }) satisfies TrackedMetric<number>,
      pullRequests: externalPrItems,
      issues: externalIssueItems,
    },
    nonContributionEvents: {
      eventsCount: eventsRes.error
        ? unavailableMetric('GitHub REST Public Events API', eventsRes.error)
        : {
            availability: 'partial' as const,
            value: normEvents.nonContributionEvents.length,
            source: 'GitHub REST Public Events API (Watch, Fork, Release, Delete, etc.)',
            note: 'Recent window only (90-day / 300-event GitHub ceiling); excluded from contribution totals.',
          },
      eventsByType: normEvents.nonContributionByType,
      records: normEvents.nonContributionEvents,
      note: 'Public non-contribution events are separated from contribution totals.',
    },
    pagination,
  };

  const validation = buildValidationReport({
    report: reportBase,
    invalidDateRecordsDropped,
    outOfRangeRecordsDropped,
    duplicatesRemoved,
    missingFieldRecords,
  });

  return {
    targetUsername,
    connectedUsername,
    accountMatchesTarget: connectedUsername.toLowerCase() === targetUsername.toLowerCase(),
    targetProfile,
    reportingPeriod: {
      year: REPORTING_YEAR,
      startIso: REPORTING_START_ISO,
      endIso: REPORTING_END_ISO,
      timezone: 'UTC',
    },
    collectedAtIso: new Date().toISOString(),
    grantedScope,
    ...reportBase,
    rateLimit,
    validation,
    warnings,
    errors,
  };
}
