import {
  isDateKeyInReportingYear,
  isWithinReportingPeriod,
  parseUtcTimestamp,
} from './dateUtils.ts';
import type {
  ContributionCalendarDay,
  ContributionLevel,
  GitHubActivityReport,
  NormalizedEventRecord,
  NormalizedIssue,
  NormalizedPullRequest,
  NormalizedRepository,
  RawPublicEventItem,
  RawRepoItem,
  RawSearchIssueItem,
  ValidationReport,
} from './githubTypes.ts';

const VALID_CONTRIBUTION_LEVELS = new Set<ContributionLevel>([
  'NONE',
  'FIRST_QUARTILE',
  'SECOND_QUARTILE',
  'THIRD_QUARTILE',
  'FOURTH_QUARTILE',
]);

// GitHub public events that are NOT counted as code contributions
const NON_CONTRIBUTION_EVENT_TYPES = new Set([
  'WatchEvent',
  'ForkEvent',
  'MemberEvent',
  'PublicEvent',
  'GollumEvent',
  'ReleaseEvent',
  'DeleteEvent',
  'SponsorshipEvent',
]);

// Events that represent contribution activity (still cross-checked separately to avoid double-counting)
const CONTRIBUTION_EVENT_TYPES = new Set([
  'PushEvent',
  'PullRequestEvent',
  'IssuesEvent',
  'PullRequestReviewEvent',
  'PullRequestReviewCommentEvent',
  'IssueCommentEvent',
  'CommitCommentEvent',
]);

export function deduplicateByKey<T>(
  items: T[],
  getKey: (item: T) => string,
): { unique: T[]; duplicatesRemoved: number } {
  const seen = new Set<string>();
  const unique: T[] = [];
  let duplicatesRemoved = 0;

  for (const item of items) {
    const key = getKey(item);
    if (seen.has(key)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(key);
    unique.push(item);
  }

  return { unique, duplicatesRemoved };
}

/**
 * Safely extracts the next pagination URL from a GitHub Link header.
 * Strictly allows only https://api.github.com URLs.
 */
export function extractNextGitHubLink(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  const parts = linkHeader.split(',');
  for (const part of parts) {
    const match = part.match(/<([^>]+)>\s*;\s*rel="next"/i);
    if (!match?.[1]) continue;
    try {
      const parsed = new URL(match[1]);
      if (parsed.protocol === 'https:' && parsed.hostname === 'api.github.com') {
        return parsed.toString();
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function extractRepoFullName(
  repositoryUrl: string | undefined,
  htmlUrl: string | undefined,
): string {
  if (repositoryUrl) {
    const marker = '/repos/';
    const idx = repositoryUrl.indexOf(marker);
    if (idx !== -1) {
      return repositoryUrl.slice(idx + marker.length).replace(/\/+$/, '');
    }
  }
  if (htmlUrl) {
    try {
      const u = new URL(htmlUrl);
      const segments = u.pathname.split('/').filter(Boolean);
      if (segments.length >= 2) {
        return `${segments[0]}/${segments[1]}`;
      }
    } catch {
      // Fallback below
    }
  }
  return 'unknown/repository';
}

export interface NormalizationResult<T> {
  items: T[];
  duplicatesRemoved: number;
  invalidDateDropped: number;
  outOfRangeDropped: number;
  missingFieldRecords: number;
}

/**
 * Ensures external URLs stored in normalized records strictly use http(s): schemes.
 * Returns empty string for malformed or unsafe schemes (e.g. javascript:, data:).
 */
export function sanitizeWebUrl(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function normalizePullRequests(
  rawItems: RawSearchIssueItem[],
  ownerUsername: string,
  dateField: 'created_at' | 'merged_at' | 'closed_at',
): NormalizationResult<NormalizedPullRequest> {
  const ownerLower = ownerUsername.toLowerCase();
  let invalidDateDropped = 0;
  let outOfRangeDropped = 0;
  let missingFieldRecords = 0;
  const normalized: NormalizedPullRequest[] = [];

  for (const item of rawItems) {
    const dateValue =
      dateField === 'merged_at'
        ? item.pull_request?.merged_at
        : item[dateField];

    if (!dateValue) {
      missingFieldRecords += 1;
      invalidDateDropped += 1;
      continue;
    }
    if (parseUtcTimestamp(dateValue) === null) {
      invalidDateDropped += 1;
      continue;
    }
    if (!isWithinReportingPeriod(dateValue)) {
      outOfRangeDropped += 1;
      continue;
    }

    const authorLogin = (item.user?.login || '').trim();
    const repoFullName = extractRepoFullName(item.repository_url, item.html_url);
    const repoOwner = repoFullName.split('/')[0]?.toLowerCase() ?? '';
    const isOwnerAuthored = authorLogin.toLowerCase() === ownerLower;
    const isExternalToOwnerRepo = !isOwnerAuthored && repoOwner === ownerLower;

    if (!authorLogin || !item.html_url || typeof item.number !== 'number') {
      missingFieldRecords += 1;
    }

    normalized.push({
      id: String(item.id ?? `${repoFullName}#${item.number ?? '0'}`),
      number: typeof item.number === 'number' ? item.number : 0,
      repoFullName,
      authorLogin: authorLogin || 'unknown',
      title: (item.title || '').trim() || 'Untitled pull request',
      url: sanitizeWebUrl(item.html_url),
      createdAt: item.created_at ?? null,
      mergedAt: item.pull_request?.merged_at ?? null,
      closedAt: item.closed_at ?? null,
      isOwnerAuthored,
      isExternalToOwnerRepo,
    });
  }

  const deduped = deduplicateByKey(normalized, (pr) => pr.url || pr.id);
  return {
    items: deduped.unique,
    duplicatesRemoved: deduped.duplicatesRemoved,
    invalidDateDropped,
    outOfRangeDropped,
    missingFieldRecords,
  };
}

export function normalizeIssues(
  rawItems: RawSearchIssueItem[],
  ownerUsername: string,
  dateField: 'created_at' | 'closed_at',
): NormalizationResult<NormalizedIssue> {
  const ownerLower = ownerUsername.toLowerCase();
  let invalidDateDropped = 0;
  let outOfRangeDropped = 0;
  let missingFieldRecords = 0;
  const normalized: NormalizedIssue[] = [];

  for (const item of rawItems) {
    // Never double-count pull requests inside issue results
    if (item.pull_request) continue;

    const dateValue = item[dateField];
    if (!dateValue) {
      missingFieldRecords += 1;
      invalidDateDropped += 1;
      continue;
    }
    if (parseUtcTimestamp(dateValue) === null) {
      invalidDateDropped += 1;
      continue;
    }
    if (!isWithinReportingPeriod(dateValue)) {
      outOfRangeDropped += 1;
      continue;
    }

    const authorLogin = (item.user?.login || '').trim();
    const repoFullName = extractRepoFullName(item.repository_url, item.html_url);
    const repoOwner = repoFullName.split('/')[0]?.toLowerCase() ?? '';
    const isOwnerAuthored = authorLogin.toLowerCase() === ownerLower;
    const isExternalToOwnerRepo = !isOwnerAuthored && repoOwner === ownerLower;

    if (!authorLogin || !item.html_url || typeof item.number !== 'number') {
      missingFieldRecords += 1;
    }

    normalized.push({
      id: String(item.id ?? `${repoFullName}#${item.number ?? '0'}`),
      number: typeof item.number === 'number' ? item.number : 0,
      repoFullName,
      authorLogin: authorLogin || 'unknown',
      title: (item.title || '').trim() || 'Untitled issue',
      url: sanitizeWebUrl(item.html_url),
      createdAt: item.created_at ?? null,
      closedAt: item.closed_at ?? null,
      isOwnerAuthored,
      isExternalToOwnerRepo,
    });
  }

  const deduped = deduplicateByKey(normalized, (issue) => issue.url || issue.id);
  return {
    items: deduped.unique,
    duplicatesRemoved: deduped.duplicatesRemoved,
    invalidDateDropped,
    outOfRangeDropped,
    missingFieldRecords,
  };
}

export function normalizeRepositoriesCreatedIn2026(
  rawRepos: RawRepoItem[],
): NormalizationResult<NormalizedRepository> {
  let invalidDateDropped = 0;
  let outOfRangeDropped = 0;
  let missingFieldRecords = 0;
  const normalized: NormalizedRepository[] = [];

  for (const repo of rawRepos) {
    if (!repo.created_at) {
      missingFieldRecords += 1;
      invalidDateDropped += 1;
      continue;
    }
    if (parseUtcTimestamp(repo.created_at) === null) {
      invalidDateDropped += 1;
      continue;
    }
    if (!isWithinReportingPeriod(repo.created_at)) {
      outOfRangeDropped += 1;
      continue;
    }
    if (!repo.full_name || !repo.html_url) {
      missingFieldRecords += 1;
    }

    normalized.push({
      id: String(repo.id ?? repo.full_name ?? `${repo.name || 'unknown'}:${repo.created_at}`),
      name: repo.name || 'unknown',
      fullName: repo.full_name || repo.name || 'unknown',
      url: sanitizeWebUrl(repo.html_url),
      createdAt: repo.created_at,
      pushedAt: repo.pushed_at ?? null,
      primaryLanguage: repo.language ?? null,
      isPrivate: Boolean(repo.private),
      isFork: Boolean(repo.fork),
      description: typeof repo.description === 'string' ? repo.description.trim() || null : null,
      stargazersCount:
        typeof repo.stargazers_count === 'number' && Number.isFinite(repo.stargazers_count)
          ? repo.stargazers_count
          : null,
      forksCount:
        typeof repo.forks_count === 'number' && Number.isFinite(repo.forks_count)
          ? repo.forks_count
          : null,
      openIssuesCount:
        typeof repo.open_issues_count === 'number' && Number.isFinite(repo.open_issues_count)
          ? repo.open_issues_count
          : null,
      languages: null,
    });
  }

  const deduped = deduplicateByKey(normalized, (r) => r.fullName.toLowerCase());
  return {
    items: deduped.unique,
    duplicatesRemoved: deduped.duplicatesRemoved,
    invalidDateDropped,
    outOfRangeDropped,
    missingFieldRecords,
  };
}

export function normalizeContributionCalendarDays(
  rawDays: Array<{
    date?: string;
    contributionCount?: number;
    weekday?: number;
    contributionLevel?: string | null;
    color?: string | null;
  }>,
): NormalizationResult<ContributionCalendarDay> {
  let invalidDateDropped = 0;
  let outOfRangeDropped = 0;
  let missingFieldRecords = 0;
  const normalized: ContributionCalendarDay[] = [];

  for (const day of rawDays) {
    if (!day.date) {
      invalidDateDropped += 1;
      missingFieldRecords += 1;
      continue;
    }
    if (!isDateKeyInReportingYear(day.date)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(day.date)) {
        outOfRangeDropped += 1;
      } else {
        invalidDateDropped += 1;
      }
      continue;
    }
    if (typeof day.contributionCount !== 'number' || !Number.isFinite(day.contributionCount)) {
      missingFieldRecords += 1;
      continue;
    }

    const rawLevel =
      typeof day.contributionLevel === 'string'
        ? (day.contributionLevel.trim().toUpperCase() as ContributionLevel)
        : null;
    const level = rawLevel && VALID_CONTRIBUTION_LEVELS.has(rawLevel) ? rawLevel : null;
    const color =
      typeof day.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(day.color.trim())
        ? day.color.trim()
        : null;

    normalized.push({
      date: day.date,
      count: Math.max(0, Math.floor(day.contributionCount)),
      weekday: typeof day.weekday === 'number' ? day.weekday : 0,
      level,
      color,
    });
  }

  const deduped = deduplicateByKey(normalized, (d) => d.date);
  return {
    items: deduped.unique.sort((a, b) => a.date.localeCompare(b.date)),
    duplicatesRemoved: deduped.duplicatesRemoved,
    invalidDateDropped,
    outOfRangeDropped,
    missingFieldRecords,
  };
}

export function normalizePublicEvents(
  rawEvents: RawPublicEventItem[],
): NormalizationResult<NormalizedEventRecord> & {
  nonContributionEvents: NormalizedEventRecord[];
  nonContributionByType: Record<string, number>;
} {
  let invalidDateDropped = 0;
  let outOfRangeDropped = 0;
  let missingFieldRecords = 0;
  const normalized: NormalizedEventRecord[] = [];

  for (const evt of rawEvents) {
    if (!evt.created_at) {
      invalidDateDropped += 1;
      missingFieldRecords += 1;
      continue;
    }
    if (parseUtcTimestamp(evt.created_at) === null) {
      invalidDateDropped += 1;
      continue;
    }
    if (!isWithinReportingPeriod(evt.created_at)) {
      outOfRangeDropped += 1;
      continue;
    }

    const type = (evt.type || 'UnknownEvent').trim();
    const isCountedAsContribution =
      CONTRIBUTION_EVENT_TYPES.has(type) && !NON_CONTRIBUTION_EVENT_TYPES.has(type);

    if (!evt.id || !evt.repo?.name) {
      missingFieldRecords += 1;
    }

    normalized.push({
      id: String(evt.id ?? `${type}-${evt.created_at}`),
      type,
      repoName: evt.repo?.name || 'unknown/repository',
      actorLogin: evt.actor?.login || 'unknown',
      createdAt: evt.created_at,
      isCountedAsContribution,
      classification: isCountedAsContribution ? 'contribution' : 'non_contribution',
    });
  }

  const deduped = deduplicateByKey(normalized, (e) => e.id);
  const nonContributionEvents = deduped.unique.filter((e) => !e.isCountedAsContribution);
  const nonContributionByType: Record<string, number> = {};
  for (const evt of nonContributionEvents) {
    nonContributionByType[evt.type] = (nonContributionByType[evt.type] ?? 0) + 1;
  }

  return {
    items: deduped.unique,
    nonContributionEvents,
    nonContributionByType,
    duplicatesRemoved: deduped.duplicatesRemoved,
    invalidDateDropped,
    outOfRangeDropped,
    missingFieldRecords,
  };
}

export function buildValidationReport(params: {
  report: Pick<
    GitHubActivityReport,
    'ownerContributions' | 'repositoryReceivedActivity' | 'nonContributionEvents' | 'pagination'
  >;
  invalidDateRecordsDropped: number;
  outOfRangeRecordsDropped: number;
  duplicatesRemoved: number;
  missingFieldRecords: number;
}): ValidationReport {
  const { report } = params;
  const hasPrIn2026 = (pr: NormalizedPullRequest) =>
    isWithinReportingPeriod(pr.createdAt) ||
    isWithinReportingPeriod(pr.mergedAt) ||
    isWithinReportingPeriod(pr.closedAt);
  const hasIssueIn2026 = (issue: NormalizedIssue) =>
    isWithinReportingPeriod(issue.createdAt) || isWithinReportingPeriod(issue.closedAt);

  const allDatesWithin2026 =
    report.ownerContributions.pullRequests.every(hasPrIn2026) &&
    report.ownerContributions.issues.every(hasIssueIn2026) &&
    report.repositoryReceivedActivity.pullRequests.every(hasPrIn2026) &&
    report.repositoryReceivedActivity.issues.every(hasIssueIn2026) &&
    report.ownerContributions.repositories.every((r) => isWithinReportingPeriod(r.createdAt)) &&
    report.ownerContributions.calendarDays.every((d) => isDateKeyInReportingYear(d.date)) &&
    report.nonContributionEvents.records.every((e) => isWithinReportingPeriod(e.createdAt));

  const trackedMetrics = [
    report.ownerContributions.commits,
    report.ownerContributions.pullRequestsOpened,
    report.ownerContributions.pullRequestsMerged,
    report.ownerContributions.issuesOpened,
    report.ownerContributions.issuesClosed,
    report.ownerContributions.codeReviewsSubmitted,
    report.ownerContributions.repositoriesCreated,
    report.ownerContributions.contributionCalendarDays,
    report.ownerContributions.calendarTotalContributions,
    report.repositoryReceivedActivity.externalPullRequestsOpened,
    report.repositoryReceivedActivity.externalIssuesOpened,
    report.nonContributionEvents.eventsCount,
  ];

  const unavailableMetricsCount = trackedMetrics.filter((m) => m.availability === 'unavailable').length;
  const partialMetricsCount = trackedMetrics.filter((m) => m.availability === 'partial').length;
  const paginationCompletedAll = report.pagination.every((p) => p.completed);

  return {
    allDatesWithin2026,
    invalidDateRecordsDropped: params.invalidDateRecordsDropped,
    outOfRangeRecordsDropped: params.outOfRangeRecordsDropped,
    duplicatesRemoved: params.duplicatesRemoved,
    missingFieldRecords: params.missingFieldRecords,
    paginationCompletedAll,
    unavailableMetricsCount,
    partialMetricsCount,
    checkedAtIso: new Date().toISOString(),
  };
}
