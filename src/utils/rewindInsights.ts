import type {
  ContributionCalendarDay,
  GitHubActivityReport,
  NormalizedRepository,
  TrackedMetric,
} from '../../server/githubTypes';

export interface MonthlyBucket {
  monthIndex: number;
  label: string;
  count: number;
}

export interface LanguageStat {
  language: string;
  count: number;
}

export interface WeekdayBucket {
  weekdayIndex: number;
  label: string;
  count: number;
}

export interface PersonalityTrait {
  label: string;
  value: string;
  detail: string;
}

export interface CodingPersonality {
  status: 'derived' | 'zero' | 'insufficient';
  archetype: string;
  tagline: string;
  narrative: string;
  evidence: string[];
  traits: PersonalityTrait[];
}

export interface RewindInsights {
  topActiveDays: ContributionCalendarDay[];
  monthlyBuckets: MonthlyBucket[];
  busiestMonth: MonthlyBucket | null;
  weekdayDistribution: WeekdayBucket[];
  mostActiveWeekday: WeekdayBucket | null;
  longestStreak2026: number;
  activeDaysCount: number;
  calendarDaysCount: number;
  calendarTotal: number;
  averagePerActiveDay: number | null;
  maxMonthlyCount: number;
  maxWeekdayCount: number;
  prMergeRatePct: number | null;
  issueCloseRatePct: number | null;
  recentRepos2026: NormalizedRepository[];
  originalReposCount: number;
  forkedReposCount: number;
  topLanguages2026: LanguageStat[];
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const MS_PER_DAY = 86_400_000;
const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

/**
 * Formats a tracked numeric metric without ever conflating unavailable (null) with genuine zero.
 */
export function formatTrackedMetricValue(metric: TrackedMetric<number> | undefined | null): string {
  if (!metric || metric.availability === 'unavailable' || metric.value === null) {
    return 'Unavailable';
  }
  return NUMBER_FORMATTER.format(metric.value);
}

export function isMetricAvailable(metric: TrackedMetric<number> | undefined | null): boolean {
  return Boolean(metric && metric.availability !== 'unavailable' && metric.value !== null);
}

/**
 * Safely computes a rounded percentage only when both numerator and denominator are verified
 * and denominator is strictly greater than zero. Never invents values for missing data.
 */
export function computeVerifiedRatioPct(
  numerator: TrackedMetric<number> | undefined | null,
  denominator: TrackedMetric<number> | undefined | null,
): number | null {
  if (!isMetricAvailable(numerator) || !isMetricAvailable(denominator)) {
    return null;
  }
  const num = numerator!.value!;
  const den = denominator!.value!;
  if (den <= 0 || num < 0) {
    return null;
  }
  return Math.min(100, Math.round((num / den) * 100));
}

/**
 * Computes strictly factual 2026 insights from a validated GitHubActivityReport.
 * Never fabricates rankings, scores, achievements, or comparisons.
 */
export function deriveRewindInsights(report: GitHubActivityReport): RewindInsights {
  const valid2026Days = report.ownerContributions.calendarDays
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date) && d.date.startsWith('2026-'))
    .map((d) => ({ ...d, count: Math.max(0, Math.floor(d.count)) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const monthlyBuckets: MonthlyBucket[] = MONTH_SHORT.map((label, monthIndex) => ({
    monthIndex,
    label,
    count: 0,
  }));

  const weekdayDistribution: WeekdayBucket[] = WEEKDAY_SHORT.map((label, weekdayIndex) => ({
    weekdayIndex,
    label,
    count: 0,
  }));

  let calendarTotal = 0;
  let activeDaysCount = 0;

  // Compute longest consecutive active streak strictly inside 2026 UTC
  let longestStreak2026 = 0;
  let currentStreak = 0;
  let prevMs: number | null = null;

  for (const day of valid2026Days) {
    calendarTotal += day.count;
    const monthIdx = Number(day.date.slice(5, 7)) - 1;
    if (monthIdx >= 0 && monthIdx < 12) {
      monthlyBuckets[monthIdx].count += day.count;
    }

    const ms = Date.parse(`${day.date}T00:00:00Z`);
    const weekdayIdx = Number.isFinite(ms) ? new Date(ms).getUTCDay() : day.weekday;
    if (weekdayIdx >= 0 && weekdayIdx < 7) {
      weekdayDistribution[weekdayIdx].count += day.count;
    }

    if (day.count > 0) {
      activeDaysCount += 1;
      if (prevMs !== null && ms - prevMs === MS_PER_DAY) {
        currentStreak += 1;
      } else {
        currentStreak = 1;
      }
      if (currentStreak > longestStreak2026) {
        longestStreak2026 = currentStreak;
      }
    } else {
      currentStreak = 0;
    }
    prevMs = ms;
  }

  let maxMonthlyCount = 0;
  let busiestMonth: MonthlyBucket | null = null;
  for (const bucket of monthlyBuckets) {
    if (bucket.count > maxMonthlyCount) {
      maxMonthlyCount = bucket.count;
      busiestMonth = bucket;
    }
  }
  if (maxMonthlyCount === 0) {
    busiestMonth = null;
  }

  let maxWeekdayCount = 0;
  let mostActiveWeekday: WeekdayBucket | null = null;
  for (const bucket of weekdayDistribution) {
    if (bucket.count > maxWeekdayCount) {
      maxWeekdayCount = bucket.count;
      mostActiveWeekday = bucket;
    }
  }
  if (maxWeekdayCount === 0) {
    mostActiveWeekday = null;
  }

  const topActiveDays = valid2026Days
    .filter((d) => d.count > 0)
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.date.localeCompare(b.date)))
    .slice(0, 5);

  const valid2026Repos = report.ownerContributions.repositories
    .filter((r) => typeof r.createdAt === 'string' && r.createdAt.startsWith('2026-'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  let originalReposCount = 0;
  let forkedReposCount = 0;
  const langCounts = new Map<string, number>();
  for (const repo of valid2026Repos) {
    if (repo.isFork) {
      forkedReposCount += 1;
    } else {
      originalReposCount += 1;
    }
    if (!repo.primaryLanguage) continue;
    langCounts.set(repo.primaryLanguage, (langCounts.get(repo.primaryLanguage) ?? 0) + 1);
  }
  const topLanguages2026: LanguageStat[] = Array.from(langCounts.entries())
    .map(([language, count]) => ({ language, count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.language.localeCompare(b.language)))
    .slice(0, 6);

  const averagePerActiveDay =
    activeDaysCount > 0 ? Math.round((calendarTotal / activeDaysCount) * 10) / 10 : null;

  return {
    topActiveDays,
    monthlyBuckets,
    busiestMonth,
    weekdayDistribution,
    mostActiveWeekday,
    longestStreak2026,
    activeDaysCount,
    calendarDaysCount: valid2026Days.length,
    calendarTotal,
    averagePerActiveDay,
    maxMonthlyCount,
    maxWeekdayCount,
    prMergeRatePct: computeVerifiedRatioPct(
      report.ownerContributions.pullRequestsMerged,
      report.ownerContributions.pullRequestsOpened,
    ),
    issueCloseRatePct: computeVerifiedRatioPct(
      report.ownerContributions.issuesClosed,
      report.ownerContributions.issuesOpened,
    ),
    recentRepos2026: valid2026Repos,
    originalReposCount,
    forkedReposCount,
    topLanguages2026,
  };
}

/**
 * Generates a grounded, documentary Coding Personality strictly from verified 2026 data.
 * Never fabricates scores, global percentiles, or achievements when metrics are unavailable or zero.
 */
export function deriveCodingPersonality(
  report: GitHubActivityReport,
  insights: RewindInsights,
): CodingPersonality {
  const oc = report.ownerContributions;

  const commits = isMetricAvailable(oc.commits) ? oc.commits.value! : null;
  const calendarTotal = isMetricAvailable(oc.calendarTotalContributions)
    ? oc.calendarTotalContributions.value!
    : insights.calendarDaysCount > 0
      ? insights.calendarTotal
      : null;
  const prsOpened = isMetricAvailable(oc.pullRequestsOpened) ? oc.pullRequestsOpened.value! : null;
  const prsMerged = isMetricAvailable(oc.pullRequestsMerged) ? oc.pullRequestsMerged.value! : null;
  const reviews = isMetricAvailable(oc.codeReviewsSubmitted) ? oc.codeReviewsSubmitted.value! : null;
  const issuesOpened = isMetricAvailable(oc.issuesOpened) ? oc.issuesOpened.value! : null;
  const issuesClosed = isMetricAvailable(oc.issuesClosed) ? oc.issuesClosed.value! : null;
  const reposCreated = isMetricAvailable(oc.repositoriesCreated)
    ? oc.repositoriesCreated.value!
    : null;

  const availableValues = [
    commits,
    calendarTotal,
    prsOpened,
    prsMerged,
    reviews,
    issuesOpened,
    issuesClosed,
    reposCreated,
  ].filter((v): v is number => v !== null);

  if (availableValues.length === 0) {
    return {
      status: 'insufficient',
      archetype: 'Profile Pending Verification',
      tagline: 'Not enough verified 2026 metrics were returned to shape a coding profile.',
      narrative:
        'All tracked GitHub activity categories were unavailable for this session. Re-run collection when GitHub GraphQL and REST limits allow to derive a grounded 2026 portrait.',
      evidence: [],
      traits: [],
    };
  }

  const totalSignal = availableValues.reduce((sum, v) => sum + v, 0);
  if (totalSignal === 0) {
    return {
      status: 'zero',
      archetype: 'The Quiet Horizon',
      tagline: 'Zero verified public activity was recorded during the 2026 UTC window.',
      narrative:
        'Your connected 2026 GitHub snapshot returned verified counts of zero across available public categories. Private contributions restricted by scope or activity outside 2026 are intentionally excluded.',
      evidence: [
        'All available public 2026 counters returned 0',
        'No estimates or historical years are blended in',
      ],
      traits: [],
    };
  }

  const evidence: string[] = [];
  if (commits !== null && commits > 0) {
    evidence.push(`${NUMBER_FORMATTER.format(commits)} verified public commits`);
  }
  if (insights.calendarDaysCount > 0 && insights.activeDaysCount > 0) {
    evidence.push(
      `${NUMBER_FORMATTER.format(insights.activeDaysCount)} active days · ${insights.longestStreak2026}-day longest streak`,
    );
  }
  if (prsOpened !== null && prsOpened > 0) {
    const mergedPart =
      prsMerged !== null ? ` (${NUMBER_FORMATTER.format(prsMerged)} merged)` : '';
    evidence.push(`${NUMBER_FORMATTER.format(prsOpened)} pull requests opened${mergedPart}`);
  }
  if (reviews !== null && reviews > 0) {
    evidence.push(`${NUMBER_FORMATTER.format(reviews)} code reviews submitted`);
  }
  if (issuesOpened !== null && issuesOpened > 0) {
    const closedPart =
      issuesClosed !== null ? `, ${NUMBER_FORMATTER.format(issuesClosed)} closed` : '';
    evidence.push(`${NUMBER_FORMATTER.format(issuesOpened)} issues opened${closedPart}`);
  }
  if (reposCreated !== null && reposCreated > 0) {
    evidence.push(
      `${NUMBER_FORMATTER.format(reposCreated)} new ${reposCreated === 1 ? 'repository' : 'repositories'} created in 2026`,
    );
  }

  const traits: PersonalityTrait[] = [];
  if (insights.busiestMonth) {
    const share =
      insights.calendarTotal > 0
        ? Math.round((insights.busiestMonth.count / insights.calendarTotal) * 100)
        : null;
    traits.push({
      label: 'Peak Month',
      value: insights.busiestMonth.label,
      detail:
        share !== null
          ? `${NUMBER_FORMATTER.format(insights.busiestMonth.count)} contributions (${share}% of calendar total)`
          : `${NUMBER_FORMATTER.format(insights.busiestMonth.count)} contributions`,
    });
  }
  if (insights.mostActiveWeekday) {
    traits.push({
      label: 'Strongest Day',
      value: insights.mostActiveWeekday.label,
      detail: `${NUMBER_FORMATTER.format(insights.mostActiveWeekday.count)} contributions across 2026 UTC`,
    });
  }
  if (insights.averagePerActiveDay !== null) {
    traits.push({
      label: 'Active Day Pace',
      value: `${insights.averagePerActiveDay}`,
      detail: 'Average contributions per active day',
    });
  }
  if (insights.topLanguages2026.length > 0) {
    traits.push({
      label: 'Lead Language',
      value: insights.topLanguages2026[0].language,
      detail: `Primary language in ${insights.topLanguages2026[0].count} new 2026 ${insights.topLanguages2026[0].count === 1 ? 'repo' : 'repos'}`,
    });
  }

  const busiestShare =
    insights.busiestMonth && insights.calendarTotal > 0
      ? insights.busiestMonth.count / insights.calendarTotal
      : 0;
  const collabCount = (reviews ?? 0) + (prsOpened ?? 0);
  const issueTotal = (issuesOpened ?? 0) + (issuesClosed ?? 0);

  if ((reviews ?? 0) >= 3 && (reviews ?? 0) >= (prsOpened ?? 0)) {
    return {
      status: 'derived',
      archetype: 'The Craft Reviewer',
      tagline: 'Thoughtful feedback and code quality anchored your 2026 activity.',
      narrative: `Your verified 2026 record stands out for review engagement: ${NUMBER_FORMATTER.format(reviews!)} submitted code reviews alongside your own engineering output. You spent substantial energy helping code land cleanly.`,
      evidence: evidence.slice(0, 4),
      traits: traits.slice(0, 4),
    };
  }

  if (insights.activeDaysCount >= 180 || insights.longestStreak2026 >= 21) {
    return {
      status: 'derived',
      archetype: 'The Steady Architect',
      tagline: 'Consistency over bursts defined how you built throughout 2026.',
      narrative: `With ${NUMBER_FORMATTER.format(insights.activeDaysCount)} active days and a longest streak of ${insights.longestStreak2026} consecutive days in 2026 UTC, your rhythm favors durable, repeatable progress week after week.`,
      evidence: evidence.slice(0, 4),
      traits: traits.slice(0, 4),
    };
  }

  if ((reposCreated ?? 0) >= 5 && insights.topLanguages2026.length >= 2) {
    return {
      status: 'derived',
      archetype: 'The Builder & Explorer',
      tagline: 'New ideas quickly became real repositories across multiple tools.',
      narrative: `You created ${NUMBER_FORMATTER.format(reposCreated!)} new public repositories in 2026 spanning ${insights.topLanguages2026.map((l) => l.language).slice(0, 3).join(', ')}. Your year favored prototyping and launching fresh canvases.`,
      evidence: evidence.slice(0, 4),
      traits: traits.slice(0, 4),
    };
  }

  if ((prsMerged ?? 0) >= 5 && insights.prMergeRatePct !== null && insights.prMergeRatePct >= 70) {
    return {
      status: 'derived',
      archetype: 'The Focused Shipper',
      tagline: 'Pull requests you opened moved reliably from branch to merge.',
      narrative: `Out of ${NUMBER_FORMATTER.format(prsOpened!)} verified pull requests opened in 2026, ${NUMBER_FORMATTER.format(prsMerged!)} were merged (${insights.prMergeRatePct}%). Your workflow emphasized closing loops and shipping changes.`,
      evidence: evidence.slice(0, 4),
      traits: traits.slice(0, 4),
    };
  }

  if (busiestShare >= 0.45 && insights.busiestMonth) {
    return {
      status: 'derived',
      archetype: 'The Deep-Focus Sprinter',
      tagline: 'Intense, concentrated bursts powered your biggest 2026 output.',
      narrative: `${Math.round(busiestShare * 100)}% of your recorded 2026 calendar contributions clustered in ${insights.busiestMonth.label} (${NUMBER_FORMATTER.format(insights.busiestMonth.count)} contributions), showing a project-driven cadence built around focused sprints.`,
      evidence: evidence.slice(0, 4),
      traits: traits.slice(0, 4),
    };
  }

  if (collabCount > 0 && issueTotal > 0 && (commits ?? 0) > 0) {
    return {
      status: 'derived',
      archetype: 'The Systems Craftsman',
      tagline: 'Commits, pull requests, and issues moved together in a balanced loop.',
      narrative: `Your 2026 record combines direct code changes, structured pull request delivery, and issue tracking rather than relying on a single activity channel.`,
      evidence: evidence.slice(0, 4),
      traits: traits.slice(0, 4),
    };
  }

  if ((reposCreated ?? 0) >= 3) {
    return {
      status: 'derived',
      archetype: 'The Project Initiator',
      tagline: 'Turning concepts into fresh repositories shaped your 2026 timeline.',
      narrative: `With ${NUMBER_FORMATTER.format(reposCreated!)} new public repositories created in 2026 UTC, your verified activity highlights starting and organizing dedicated project spaces.`,
      evidence: evidence.slice(0, 4),
      traits: traits.slice(0, 4),
    };
  }

  return {
    status: 'derived',
    archetype: 'The Deliberate Builder',
    tagline: 'Measured, purposeful contributions defined your verified 2026 record.',
    narrative: `Every number in your 2026 snapshot reflects concrete, verified public work—whether shipping commits, iterating on projects, or managing issues and pull requests at your own pace.`,
    evidence: evidence.slice(0, 4),
    traits: traits.slice(0, 4),
  };
}
