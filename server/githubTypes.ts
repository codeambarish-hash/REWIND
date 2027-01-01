export type MetricAvailability = 'available' | 'partial' | 'unavailable';

export interface ReportingPeriod {
  year: 2026;
  startIso: string;
  endIso: string;
  timezone: 'UTC';
}

export interface GitHubAccountInfo {
  login: string;
  name: string | null;
  avatarUrl: string | null;
  profileUrl: string;
  bio?: string | null;
  publicRepos?: number | null;
  followers?: number | null;
  following?: number | null;
  company?: string | null;
  location?: string | null;
  blog?: string | null;
  accountCreatedAt?: string | null;
}

export interface PaginationMeta {
  endpoint: string;
  pagesFetched: number;
  itemsFetched: number;
  completed: boolean;
  truncatedReason: string | null;
}

export interface RateLimitBucket {
  limit: number | null;
  remaining: number | null;
  resetAtIso: string | null;
  rateLimited: boolean;
}

export interface RateLimitInfo extends RateLimitBucket {
  resource?: string | null;
  byResource?: Record<string, RateLimitBucket>;
}

export interface TrackedMetric<T = number> {
  availability: MetricAvailability;
  value: T | null;
  source: string;
  note: string | null;
}

export type ContributionLevel =
  | 'NONE'
  | 'FIRST_QUARTILE'
  | 'SECOND_QUARTILE'
  | 'THIRD_QUARTILE'
  | 'FOURTH_QUARTILE';

export interface ContributionCalendarDay {
  date: string;
  count: number;
  weekday: number;
  level: ContributionLevel | null;
  color: string | null;
}

export interface NormalizedPullRequest {
  id: string;
  number: number;
  repoFullName: string;
  authorLogin: string;
  title: string;
  url: string;
  createdAt: string | null;
  mergedAt: string | null;
  closedAt: string | null;
  isOwnerAuthored: boolean;
  isExternalToOwnerRepo: boolean;
}

export interface NormalizedIssue {
  id: string;
  number: number;
  repoFullName: string;
  authorLogin: string;
  title: string;
  url: string;
  createdAt: string | null;
  closedAt: string | null;
  isOwnerAuthored: boolean;
  isExternalToOwnerRepo: boolean;
}

export interface NormalizedRepository {
  id: string;
  name: string;
  fullName: string;
  url: string;
  createdAt: string;
  pushedAt: string | null;
  primaryLanguage: string | null;
  isPrivate: boolean;
  isFork: boolean;
  description?: string | null;
  /** Current GitHub snapshot value (NOT historical 2026 star count). */
  stargazersCount?: number | null;
  /** Current GitHub snapshot value (NOT historical 2026 fork count). */
  forksCount?: number | null;
  openIssuesCount?: number | null;
  /** Optional detected byte counts by language from GitHub REST /languages. */
  languages?: Record<string, number> | null;
}

export interface NormalizedEventRecord {
  id: string;
  type: string;
  repoName: string;
  actorLogin: string;
  createdAt: string;
  isCountedAsContribution: boolean;
  classification: 'contribution' | 'non_contribution';
}

export interface ValidationReport {
  allDatesWithin2026: boolean;
  invalidDateRecordsDropped: number;
  outOfRangeRecordsDropped: number;
  duplicatesRemoved: number;
  missingFieldRecords: number;
  paginationCompletedAll: boolean;
  unavailableMetricsCount: number;
  partialMetricsCount: number;
  checkedAtIso: string;
}

export interface OwnerContributionDataset {
  commits: TrackedMetric<number>;
  pullRequestsOpened: TrackedMetric<number>;
  pullRequestsMerged: TrackedMetric<number>;
  issuesOpened: TrackedMetric<number>;
  issuesClosed: TrackedMetric<number>;
  codeReviewsSubmitted: TrackedMetric<number>;
  repositoriesCreated: TrackedMetric<number>;
  contributionCalendarDays: TrackedMetric<number>;
  calendarTotalContributions: TrackedMetric<number>;
  totalRestrictedContributionsExcluded: boolean;
  pullRequests: NormalizedPullRequest[];
  issues: NormalizedIssue[];
  repositories: NormalizedRepository[];
  calendarDays: ContributionCalendarDay[];
}

export interface RepositoryReceivedDataset {
  externalPullRequestsOpened: TrackedMetric<number>;
  externalIssuesOpened: TrackedMetric<number>;
  pullRequests: NormalizedPullRequest[];
  issues: NormalizedIssue[];
}

export interface NonContributionDataset {
  eventsCount: TrackedMetric<number>;
  eventsByType: Record<string, number>;
  records: NormalizedEventRecord[];
  note: string;
}

export interface GitHubActivityReport {
  targetUsername: string;
  connectedUsername: string;
  accountMatchesTarget: boolean;
  /** Current GitHub profile snapshot for targetUsername (distinct from 2026 historical stats). */
  targetProfile?: GitHubAccountInfo | null;
  reportingPeriod: ReportingPeriod;
  collectedAtIso: string;
  grantedScope: string;
  ownerContributions: OwnerContributionDataset;
  repositoryReceivedActivity: RepositoryReceivedDataset;
  nonContributionEvents: NonContributionDataset;
  pagination: PaginationMeta[];
  rateLimit: RateLimitInfo;
  validation: ValidationReport;
  warnings: string[];
  errors: string[];
}

/**
 * Raw GitHub REST Search Issue/PR item shape (subset used by normalizers).
 */
export interface RawSearchIssueItem {
  id?: number | string;
  number?: number;
  title?: string;
  html_url?: string;
  repository_url?: string;
  created_at?: string | null;
  closed_at?: string | null;
  updated_at?: string | null;
  user?: { login?: string | null } | null;
  pull_request?: { merged_at?: string | null } | null;
}

export interface RawRepoItem {
  id?: number | string;
  name?: string;
  full_name?: string;
  html_url?: string;
  description?: string | null;
  created_at?: string | null;
  pushed_at?: string | null;
  language?: string | null;
  stargazers_count?: number | null;
  forks_count?: number | null;
  open_issues_count?: number | null;
  private?: boolean;
  fork?: boolean;
}

export interface RawPublicEventItem {
  id?: string | number;
  type?: string;
  created_at?: string | null;
  actor?: { login?: string | null } | null;
  repo?: { name?: string | null } | null;
}
