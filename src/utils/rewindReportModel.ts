import type {
  GitHubAccountInfo,
  GitHubActivityReport,
  TrackedMetric,
} from '../../server/githubTypes';
import {
  analyzeDeveloperPersonality,
  analyzeLanguageIdentity,
  deriveVerifiedAchievements,
  selectRepositoryHighlights,
  type LanguageIdentity,
  type PersonalityAnalysis,
  type RepositoryHighlight,
  type VerifiedAchievement,
} from './developerIdentity';
import { buildDeepAnalytics, type DeepAnalyticsReport } from './deepAnalytics';
import {
  buildDeveloperStoryPackage,
  type DeveloperStoryPackage,
} from './developerStoryEngine';
import { buildHeatmapWeeks2026, type HeatmapGrid2026 } from './heatmapMath';
import {
  deriveRewindInsights,
  isMetricAvailable,
  type MonthlyBucket,
  type RewindInsights,
} from './rewindInsights';

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

export interface ReportMetricValue {
  label: string;
  value: number | null;
  formatted: string;
  availability: 'available' | 'partial' | 'unavailable';
  note?: string | null;
}

export interface RewindReportModel {
  filenameSlug: string;
  generatedAtIso: string;
  header: {
    title: 'MY GITHUB REWIND 2026';
    dateRange: 'January 1 – December 31, 2026';
    timezone: 'UTC';
    displayName: string;
    login: string;
    avatarUrl: string | null;
    profileUrl: string;
    bio: string | null;
  };
  activityOverview: {
    totalContributions: ReportMetricValue;
    totalCommits: ReportMetricValue;
    pullRequestsOpened: ReportMetricValue;
    pullRequestsMerged: ReportMetricValue;
    issuesOpened: ReportMetricValue;
    issuesClosed: ReportMetricValue;
    repositoriesCreated: ReportMetricValue;
    repositoriesContributedTo: ReportMetricValue;
    activeDays: ReportMetricValue;
    longestStreak: ReportMetricValue;
    cards: ReportMetricValue[];
  };
  heatmap: HeatmapGrid2026 & {
    available: boolean;
    unrecordedDays: number;
    availabilityNote: string | null;
  };
  monthlyActivity: {
    available: boolean;
    months: MonthlyBucket[];
    maxMonthlyCount: number;
    busiestMonth: MonthlyBucket | null;
    leastActiveMonth: MonthlyBucket | null;
    recordedMonthsCount: number;
  };
  languages: LanguageIdentity;
  repositories: RepositoryHighlight[];
  collaboration: {
    pullRequestsOpened: ReportMetricValue;
    pullRequestsMerged: ReportMetricValue;
    prMergeRatePct: number | null;
    issuesOpened: ReportMetricValue;
    issuesClosed: ReportMetricValue;
    issueCloseRatePct: number | null;
    codeReviewsSubmitted: ReportMetricValue;
    externalPullRequestsReceived: ReportMetricValue;
    externalIssuesReceived: ReportMetricValue;
  };
  identityAndAchievements: {
    personality: PersonalityAnalysis;
    achievements: VerifiedAchievement[];
    mostActiveRepository: RepositoryHighlight | null;
    mostActivePeriod: string | null;
    highlights: string[];
  };
  finalSummary: {
    heading: 'YOUR 2026 IN CODE';
    totalContributionsText: string;
    totalCommitsText: string;
    topLanguageText: string;
    mostActiveMonthText: string;
    repositoryCountText: string;
    developerIdentityText: string;
    closingStatement: string;
  };
  sharing: {
    disclosureItems: string[];
    shareText: string;
  };
  deepAnalytics: DeepAnalyticsReport;
  developerStory: DeveloperStoryPackage;
  dataIntegrity: {
    allDatesWithin2026: boolean;
    unavailableMetricsCount: number;
    restrictedExcluded: boolean;
    collectedAtIso: string;
  };
}

function sanitizeFilenameSlug(username: string): string {
  const cleaned = username.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return `github-rewind-2026-${cleaned || 'developer'}`;
}

function fromTracked(
  label: string,
  metric: TrackedMetric<number> | undefined | null,
  fallbackNote?: string | null,
): ReportMetricValue {
  if (!metric || metric.availability === 'unavailable' || metric.value === null) {
    return {
      label,
      value: null,
      formatted: 'Unavailable',
      availability: 'unavailable',
      note: metric?.note ?? fallbackNote ?? null,
    };
  }
  return {
    label,
    value: metric.value,
    formatted: NUMBER_FORMATTER.format(metric.value),
    availability: metric.availability,
    note: metric.note ?? fallbackNote ?? null,
  };
}

function fromComputed(
  label: string,
  value: number | null,
  suffix = '',
  note?: string | null,
  availability: 'available' | 'partial' = 'available',
): ReportMetricValue {
  if (value === null || !Number.isFinite(value)) {
    return {
      label,
      value: null,
      formatted: 'Unavailable',
      availability: 'unavailable',
      note: note ?? null,
    };
  }
  return {
    label,
    value,
    formatted: `${NUMBER_FORMATTER.format(value)}${suffix}`,
    availability,
    note: note ?? null,
  };
}

/**
 * Counts unique repositories with verified 2026 activity from PRs, issues, and created repos.
 * Clearly marked partial when only public REST/search records are available.
 */
function countRepositoriesContributedTo(report: GitHubActivityReport): ReportMetricValue {
  const oc = report.ownerContributions;
  const repoSet = new Set<string>();
  for (const repo of oc.repositories) {
    if (repo.createdAt.startsWith('2026-') && repo.fullName) {
      repoSet.add(repo.fullName.toLowerCase());
    }
  }
  for (const pr of oc.pullRequests) {
    if (pr.repoFullName) {
      repoSet.add(pr.repoFullName.toLowerCase());
    }
  }
  for (const issue of oc.issues) {
    if (issue.repoFullName) {
      repoSet.add(issue.repoFullName.toLowerCase());
    }
  }

  const anySourceAvailable =
    isMetricAvailable(oc.repositoriesCreated) ||
    isMetricAvailable(oc.pullRequestsOpened) ||
    isMetricAvailable(oc.issuesOpened);

  if (!anySourceAvailable) {
    return fromComputed(
      'Repos Contributed To',
      null,
      '',
      'Unavailable because PR, issue, and repository records were not returned.',
    );
  }

  return fromComputed(
    'Repos Contributed To',
    repoSet.size,
    '',
    'Unique public repositories appearing in verified 2026 PR, issue, or creation records.',
    'partial',
  );
}

/**
 * Finds the least active month only when at least 2 recorded 2026 months exist and activity varies.
 */
function findLeastActiveMonth(
  months: MonthlyBucket[],
  recordedMonthsSet: Set<number>,
): MonthlyBucket | null {
  if (recordedMonthsSet.size < 2) return null;
  const recorded = months.filter((m) => recordedMonthsSet.has(m.monthIndex));
  const hasAnyPositive = recorded.some((m) => m.count > 0);
  if (!hasAnyPositive) return null;
  const sorted = [...recorded].sort((a, b) =>
    a.count !== b.count ? a.count - b.count : a.monthIndex - b.monthIndex,
  );
  // Only meaningful if there is contrast between highest and lowest month
  if (sorted[0].count === sorted[sorted.length - 1].count) return null;
  return sorted[0];
}

function buildClosingStatement(params: {
  totalContributions: ReportMetricValue;
  totalCommits: ReportMetricValue;
  busiestMonth: MonthlyBucket | null;
  topLanguage: string | null;
  reposCreated: ReportMetricValue;
  personality: PersonalityAnalysis;
}): string {
  const { totalContributions, totalCommits, busiestMonth, topLanguage, reposCreated, personality } =
    params;

  if (personality.status === 'insufficient') {
    return 'Some 2026 GitHub metrics were unavailable for this session. Re-run collection when API access permits to generate a fuller summary.';
  }
  if (personality.status === 'zero') {
    return 'Verified public counters recorded zero activity inside January 1 – December 31, 2026 (UTC). Private contributions outside granted scopes are intentionally excluded.';
  }

  const parts: string[] = [];
  if (totalContributions.value !== null) {
    parts.push(`${totalContributions.formatted} verified public contributions`);
  }
  if (totalCommits.value !== null) {
    parts.push(`${totalCommits.formatted} commit contributions`);
  }
  const leadSentence =
    parts.length > 0
      ? `Across 2026 UTC, your verified public record captures ${parts.join(' including ')}.`
      : 'Across 2026 UTC, every metric in this report comes exclusively from verified GitHub API responses.';

  const extras: string[] = [];
  if (busiestMonth) {
    extras.push(`momentum peaked in ${busiestMonth.label} (${NUMBER_FORMATTER.format(busiestMonth.count)})`);
  }
  if (reposCreated.value !== null && reposCreated.value > 0) {
    extras.push(
      `${reposCreated.formatted} public ${reposCreated.value === 1 ? 'repository was' : 'repositories were'} created`,
    );
  }
  if (topLanguage) {
    extras.push(`${topLanguage} led detected 2026 repository code`);
  }

  if (extras.length === 0) {
    return leadSentence;
  }
  return `${leadSentence} Your ${extras.join(', ')}.`;
}

/**
 * Pure single-source-of-truth builder shared by the Report Preview UI,
 * multi-page A4 PDF exporter, multi-page PNG exporter, and 5 Social Cards.
 */
export function buildRewindReportModel(
  report: GitHubActivityReport,
  connectedAccount: GitHubAccountInfo | null,
  existingInsights?: RewindInsights | null,
): RewindReportModel {
  const insights = existingInsights ?? deriveRewindInsights(report);
  const profile = report.targetProfile ?? connectedAccount;
  const oc = report.ownerContributions;

  const login = profile?.login ?? report.targetUsername;
  const displayName = profile?.name?.trim() || `@${login}`;
  const avatarUrl = profile?.avatarUrl ?? null;
  const profileUrl = profile?.profileUrl ?? `https://github.com/${encodeURIComponent(login)}`;

  const heatmapGrid = buildHeatmapWeeks2026(oc.calendarDays);
  const unrecordedDays = Math.max(0, 365 - heatmapGrid.daysRecorded);
  const heatmapAvailable =
    oc.calendarTotalContributions.availability !== 'unavailable' && heatmapGrid.daysRecorded > 0;

  // Separate Total Contributions vs Total Commits strictly
  const totalContributions =
    oc.calendarTotalContributions.availability !== 'unavailable' &&
    oc.calendarTotalContributions.value !== null
      ? fromTracked('Total Contributions', oc.calendarTotalContributions)
      : heatmapGrid.daysRecorded > 0
        ? fromComputed('Total Contributions', heatmapGrid.totalContributions)
        : fromTracked(
            'Total Contributions',
            oc.calendarTotalContributions,
            'GitHub GraphQL contributionCalendar total was unavailable.',
          );

  const totalCommits = fromTracked(
    'Total Commits',
    oc.commits,
    'Tracked separately from total contributions; unavailable from API.',
  );

  const pullRequestsOpened = fromTracked('PRs Opened', oc.pullRequestsOpened);
  const pullRequestsMerged = fromTracked('PRs Merged', oc.pullRequestsMerged);
  const issuesOpened = fromTracked('Issues Opened', oc.issuesOpened);
  const issuesClosed = fromTracked('Issues Closed', oc.issuesClosed);
  const repositoriesCreated = fromTracked('Repos Created', oc.repositoriesCreated);
  const repositoriesContributedTo = countRepositoriesContributedTo(report);
  const activeDays = heatmapAvailable
    ? fromComputed('Active Days', insights.activeDaysCount)
    : fromComputed('Active Days', null, '', 'Contribution calendar data unavailable.');
  const longestStreak = heatmapAvailable
    ? fromComputed(
        'Longest Streak',
        insights.longestStreak2026,
        insights.longestStreak2026 === 1 ? ' day' : ' days',
      )
    : fromComputed('Longest Streak', null, '', 'Requires recorded 2026 UTC calendar days.');

  const activityCards: ReportMetricValue[] = [
    totalContributions,
    totalCommits,
    pullRequestsOpened,
    pullRequestsMerged,
    issuesOpened,
    issuesClosed,
    repositoriesCreated,
    repositoriesContributedTo,
    activeDays,
    longestStreak,
  ];

  // Track which calendar months actually have recorded calendar days
  const recordedMonthsSet = new Set<number>();
  for (const day of oc.calendarDays) {
    if (/^2026-\d{2}-\d{2}$/.test(day.date)) {
      recordedMonthsSet.add(Number(day.date.slice(5, 7)) - 1);
    }
  }
  const leastActiveMonth = heatmapAvailable
    ? findLeastActiveMonth(insights.monthlyBuckets, recordedMonthsSet)
    : null;

  const languages = analyzeLanguageIdentity(oc.repositories);
  const repositories = selectRepositoryHighlights(report);
  const personality = analyzeDeveloperPersonality(report, insights, languages);
  const achievements = deriveVerifiedAchievements(report, insights, languages, repositories);
  const mostActiveRepository =
    repositories.find((r) => r.totalActivityRecords2026 > 0) ?? null;

  const highlights: string[] = [];
  if (heatmapAvailable && insights.topActiveDays.length > 0) {
    const peak = insights.topActiveDays[0];
    highlights.push(
      `Peak day: ${peak.date} (${NUMBER_FORMATTER.format(peak.count)} contributions)`,
    );
  }
  if (insights.mostActiveWeekday) {
    highlights.push(
      `Strongest weekday: ${insights.mostActiveWeekday.label} (${NUMBER_FORMATTER.format(insights.mostActiveWeekday.count)} contributions)`,
    );
  }
  if (insights.averagePerActiveDay !== null) {
    highlights.push(`Pace: ${insights.averagePerActiveDay} contributions per active day`);
  }
  if (mostActiveRepository) {
    highlights.push(
      `Most active 2026 repo: ${mostActiveRepository.name} (${mostActiveRepository.totalActivityRecords2026} PR/issue records)`,
    );
  }

  const closingStatement = buildClosingStatement({
    totalContributions,
    totalCommits,
    busiestMonth: insights.busiestMonth,
    topLanguage: languages.topLanguage,
    reposCreated: repositoriesCreated,
    personality,
  });

  const shareText = [
    `My GitHub Rewind 2026 — @${login}`,
    `Period: January 1 – December 31, 2026 (UTC)`,
    `Contributions: ${totalContributions.formatted} | Commits: ${totalCommits.formatted}`,
    `Top Language (2026 repos): ${languages.topLanguage ?? 'Unavailable'} | Identity: ${personality.title}`,
  ].join('\n');

  return {
    filenameSlug: sanitizeFilenameSlug(login),
    generatedAtIso: new Date().toISOString(),
    header: {
      title: 'MY GITHUB REWIND 2026',
      dateRange: 'January 1 – December 31, 2026',
      timezone: 'UTC',
      displayName,
      login,
      avatarUrl,
      profileUrl,
      bio: profile?.bio ?? null,
    },
    activityOverview: {
      totalContributions,
      totalCommits,
      pullRequestsOpened,
      pullRequestsMerged,
      issuesOpened,
      issuesClosed,
      repositoriesCreated,
      repositoriesContributedTo,
      activeDays,
      longestStreak,
      cards: activityCards,
    },
    heatmap: {
      ...heatmapGrid,
      available: heatmapAvailable,
      unrecordedDays,
      availabilityNote: heatmapAvailable
        ? unrecordedDays > 0
          ? `${unrecordedDays} day${unrecordedDays === 1 ? '' : 's'} of 2026 were not returned by the calendar API and are marked separately from zero-contribution days.`
          : null
        : oc.calendarTotalContributions.note ??
          'GitHub GraphQL contributionCalendar data was unavailable for this session.',
    },
    monthlyActivity: {
      available: heatmapAvailable,
      months: insights.monthlyBuckets,
      maxMonthlyCount: insights.maxMonthlyCount,
      busiestMonth: heatmapAvailable ? insights.busiestMonth : null,
      leastActiveMonth,
      recordedMonthsCount: recordedMonthsSet.size,
    },
    languages,
    repositories,
    collaboration: {
      pullRequestsOpened,
      pullRequestsMerged,
      prMergeRatePct: insights.prMergeRatePct,
      issuesOpened,
      issuesClosed,
      issueCloseRatePct: insights.issueCloseRatePct,
      codeReviewsSubmitted: fromTracked('Code Reviews Submitted', oc.codeReviewsSubmitted),
      externalPullRequestsReceived: fromTracked(
        'External PRs Received',
        report.repositoryReceivedActivity.externalPullRequestsOpened,
      ),
      externalIssuesReceived: fromTracked(
        'External Issues Received',
        report.repositoryReceivedActivity.externalIssuesOpened,
      ),
    },
    identityAndAchievements: {
      personality,
      achievements,
      mostActiveRepository,
      mostActivePeriod: personality.mostActivePeriod,
      highlights,
    },
    finalSummary: {
      heading: 'YOUR 2026 IN CODE',
      totalContributionsText: totalContributions.formatted,
      totalCommitsText: totalCommits.formatted,
      topLanguageText: languages.topLanguage ?? 'Unavailable',
      mostActiveMonthText: insights.busiestMonth
        ? `${insights.busiestMonth.label} (${NUMBER_FORMATTER.format(insights.busiestMonth.count)})`
        : 'Unavailable',
      repositoryCountText: repositoriesCreated.formatted,
      developerIdentityText: personality.title,
      closingStatement,
    },
    sharing: {
      disclosureItems: [
        'Public GitHub display name, @username, and public 2026 activity counts',
        'No OAuth tokens, client secrets, session cookies, or private repository details are ever included',
        'Copy/Share URL shares only the public Rewind app link—your live session data stays in your browser',
      ],
      shareText,
    },
    deepAnalytics: buildDeepAnalytics(report),
    developerStory: buildDeveloperStoryPackage(report, connectedAccount, insights),
    dataIntegrity: {
      allDatesWithin2026: report.validation.allDatesWithin2026,
      unavailableMetricsCount: report.validation.unavailableMetricsCount,
      restrictedExcluded: oc.totalRestrictedContributionsExcluded,
      collectedAtIso: report.collectedAtIso,
    },
  };
}
