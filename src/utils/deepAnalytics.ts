import type {
  ContributionCalendarDay,
  GitHubActivityReport,
  MetricAvailability,
} from '../../server/githubTypes';
import {
  analyzeLanguageIdentity,
  type LanguageIdentity,
} from './developerIdentity';
import { buildHeatmapWeeks2026, type HeatmapCell } from './heatmapMath';
import { isMetricAvailable, type MonthlyBucket } from './rewindInsights';

const MS_PER_DAY = 86_400_000;
const YEAR_START = '2026-01-01';
const YEAR_END = '2026-12-31';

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

const WEEKDAY_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export interface DateRangeFilter2026 {
  startDate: string; // YYYY-MM-DD clamped to 2026-01-01..2026-12-31
  endDate: string;   // YYYY-MM-DD clamped to 2026-01-01..2026-12-31
}

export interface WeekActivityBucket {
  weekIndex: number;
  startDate: string;
  endDate: string;
  label: string;
  total: number;
  activeDays: number;
  recordedDays: number;
}

export interface MonthlyConsistencyBucket extends MonthlyBucket {
  recordedDays: number;
  activeDays: number;
  activeRatioPct: number | null;
}

export interface DistributionBucket {
  label: string;
  min: number;
  max: number | null;
  days: number;
}

export interface ActivityRun {
  startDate: string;
  endDate: string;
  days: number;
  total: number;
}

export interface AnalyzedRepositoryRow {
  fullName: string;
  name: string;
  url: string;
  description: string | null;
  primaryLanguage: string | null;
  createdAt: string | null;
  origin: 'created-2026' | 'older-or-external';
  prsIn2026: number;
  issuesIn2026: number;
  totalActivityRecords2026: number;
  starsCurrentSnapshot: number | null;
  forksCurrentSnapshot: number | null;
}

export interface CompletenessCategory {
  id: string;
  label: string;
  availability: MetricAvailability;
  source: string;
  note: string;
}

export interface GrowthInsightItem {
  id: string;
  category: string;
  title: string;
  detail: string;
  evidence: string;
}

export interface DeepAnalyticsReport {
  dateRange: DateRangeFilter2026;
  isFiltered: boolean;
  contributionStats: {
    hasCalendarData: boolean;
    recordedDays: number;
    unrecordedDaysInRange: number;
    totalContributions: number | null;
    dailyAverage: number | null;
    weeklyAverage: number | null;
    monthlyAverage: number | null;
    mostActiveDay: { date: string; count: number } | null;
    mostActiveWeek: WeekActivityBucket | null;
    mostActiveMonth: MonthlyConsistencyBucket | null;
    activeDays: number | null;
    longestStreak: { days: number; startDate: string; endDate: string } | null;
    trailingYearStreak: { days: number; asOfDate: string } | null;
  };
  patterns: {
    weekdayVsWeekend: {
      weekdayTotal: number;
      weekendTotal: number;
      weekdayDays: number;
      weekendDays: number;
      weekdayAvg: number | null;
      weekendAvg: number | null;
      weekdaySharePct: number | null;
      weekendSharePct: number | null;
    };
    monthlyConsistency: MonthlyConsistencyBucket[];
    weeklyBuckets: WeekActivityBucket[];
    maxWeeklyTotal: number;
    distributionBuckets: DistributionBucket[];
    highActivityPeriods: ActivityRun[];
    lowActivityPeriods: ActivityRun[];
    longestInactivePeriod: ActivityRun | null;
    mostConsistentWeekday: { label: string; activeDays: number; recordedDays: number; activeRatePct: number } | null;
    /** Active-day rate (activeDays / recordedDays * 100) only when >= 14 recorded days exist. */
    consistencyScorePct: number | null;
    consistencyFormulaNote: string;
    disclaimer: string;
  };
  repositoryIntelligence: {
    createdIn2026: AnalyzedRepositoryRow[];
    olderContributedIn2026: AnalyzedRepositoryRow[];
    mostActiveRepositories: AnalyzedRepositoryRow[];
    creationTimeline: MonthlyBucket[];
    languageDiversity: number;
    activityDistribution: {
      created2026Records: number;
      olderOrExternalRecords: number;
      totalRecords: number;
    };
    languages: LanguageIdentity;
  };
  collaboration: {
    pullRequestsOpened: number | null;
    pullRequestsMerged: number | null;
    pullRequestsReviewed: number | null;
    issuesOpened: number | null;
    issuesClosed: number | null;
    externalPullRequestsAuthored: number | null;
    externalIssuesAuthored: number | null;
    externalReposContributedCount: number | null;
    externalPullRequestsReceived: number | null;
    externalIssuesReceived: number | null;
    publicOrgContributions: {
      availability: MetricAvailability;
      value: number | null;
      note: string;
    };
  };
  growthInsights: GrowthInsightItem[];
  completeness: {
    categories: CompletenessCategory[];
    availableCount: number;
    partialCount: number;
    unavailableCount: number;
    coveragePct: number;
    coverageFormulaNote: string;
    limitations: string[];
    collectedAtIso: string;
  };
}

/**
 * Clamps any arbitrary filter dates strictly inside January 1 – December 31, 2026 (UTC).
 */
export function clampDateRange2026(input?: Partial<DateRangeFilter2026>): DateRangeFilter2026 {
  const isValid2026 = (s?: string) => Boolean(s && /^2026-\d{2}-\d{2}$/.test(s));
  let startDate = isValid2026(input?.startDate) ? input!.startDate! : YEAR_START;
  let endDate = isValid2026(input?.endDate) ? input!.endDate! : YEAR_END;
  if (startDate < YEAR_START) startDate = YEAR_START;
  if (startDate > YEAR_END) startDate = YEAR_END;
  if (endDate < YEAR_START) endDate = YEAR_START;
  if (endDate > YEAR_END) endDate = YEAR_END;
  if (startDate > endDate) {
    const tmp = startDate;
    startDate = endDate;
    endDate = tmp;
  }
  return { startDate, endDate };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function countDaysInclusiveUtc(startDate: string, endDate: string): number {
  const a = Date.parse(`${startDate}T00:00:00Z`);
  const b = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return 0;
  return Math.floor((b - a) / MS_PER_DAY) + 1;
}

function formatShortMonthDay(dateKey: string): string {
  const monthIdx = Number(dateKey.slice(5, 7)) - 1;
  const day = Number(dateKey.slice(8, 10));
  if (monthIdx < 0 || monthIdx > 11 || !Number.isFinite(day)) return dateKey;
  return `${MONTH_SHORT[monthIdx]} ${day}`;
}

function computeRuns(
  orderedRecorded: Array<{ date: string; count: number }>,
  predicate: (count: number) => boolean,
): ActivityRun[] {
  const runs: ActivityRun[] = [];
  let start: string | null = null;
  let prev: string | null = null;
  let prevMs = 0;
  let days = 0;
  let total = 0;

  const flush = () => {
    if (start && prev && days > 0) {
      runs.push({ startDate: start, endDate: prev, days, total });
    }
    start = null;
    prev = null;
    prevMs = 0;
    days = 0;
    total = 0;
  };

  for (const row of orderedRecorded) {
    const ms = Date.parse(`${row.date}T00:00:00Z`);
    if (!Number.isFinite(ms)) continue;
    const isConsecutive = prev !== null && ms - prevMs === MS_PER_DAY;
    if (predicate(row.count)) {
      if (!start || !isConsecutive) {
        flush();
        start = row.date;
        days = 1;
        total = row.count;
      } else {
        days += 1;
        total += row.count;
      }
      prev = row.date;
      prevMs = ms;
    } else {
      flush();
    }
  }
  flush();
  return runs;
}

function sanitizeCalendar2026(days: ContributionCalendarDay[], range: DateRangeFilter2026) {
  const byDate = new Map<string, { date: string; count: number; weekday: number }>();
  for (const d of days) {
    if (!/^2026-\d{2}-\d{2}$/.test(d.date)) continue;
    if (d.date < range.startDate || d.date > range.endDate) continue;
    const ms = Date.parse(`${d.date}T00:00:00Z`);
    if (!Number.isFinite(ms)) continue;
    const count = Math.max(0, Math.floor(d.count));
    byDate.set(d.date, {
      date: d.date,
      count,
      weekday: new Date(ms).getUTCDay(),
    });
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function buildWeeklyBuckets(
  allCalendarDays: ContributionCalendarDay[],
  range: DateRangeFilter2026,
): WeekActivityBucket[] {
  const grid = buildHeatmapWeeks2026(allCalendarDays);
  const buckets: WeekActivityBucket[] = [];

  grid.weeks.forEach((week, weekIndex) => {
    const inRangeCells = week.filter(
      (cell): cell is HeatmapCell =>
        cell !== null && cell.date >= range.startDate && cell.date <= range.endDate,
    );
    if (inRangeCells.length === 0) return;

    const recorded = inRangeCells.filter((c) => c.isRecorded);
    const total = recorded.reduce((s, c) => s + c.count, 0);
    const activeDays = recorded.filter((c) => c.count > 0).length;
    const startDate = inRangeCells[0].date;
    const endDate = inRangeCells[inRangeCells.length - 1].date;

    buckets.push({
      weekIndex,
      startDate,
      endDate,
      label: `${formatShortMonthDay(startDate)} – ${formatShortMonthDay(endDate)}`,
      total,
      activeDays,
      recordedDays: recorded.length,
    });
  });

  return buckets;
}

/**
 * Computes deep, strictly factual 2026 GitHub analytics from an authenticated GitHubActivityReport.
 * Supports optional date sub-range filtering clamped strictly inside Jan 1 – Dec 31, 2026 UTC.
 */
export function buildDeepAnalytics(
  report: GitHubActivityReport,
  dateFilter?: Partial<DateRangeFilter2026>,
): DeepAnalyticsReport {
  const dateRange = clampDateRange2026(dateFilter);
  const isFiltered = dateRange.startDate !== YEAR_START || dateRange.endDate !== YEAR_END;
  const oc = report.ownerContributions;

  const calendarAvailable =
    oc.calendarTotalContributions.availability !== 'unavailable' || oc.calendarDays.length > 0;
  const recordedDaysList = sanitizeCalendar2026(oc.calendarDays, dateRange);
  const recordedDaysCount = recordedDaysList.length;
  const totalCalendarDaysInRange = countDaysInclusiveUtc(dateRange.startDate, dateRange.endDate);
  const unrecordedDaysInRange = Math.max(0, totalCalendarDaysInRange - recordedDaysCount);

  const hasCalendarData = calendarAvailable && recordedDaysCount > 0;

  // Weekly buckets strictly inside range
  const weeklyBuckets = buildWeeklyBuckets(oc.calendarDays, dateRange);
  const weeksWithRecordedData = weeklyBuckets.filter((w) => w.recordedDays > 0);
  const maxWeeklyTotal = weeklyBuckets.reduce((max, w) => Math.max(max, w.total), 0);

  // Monthly consistency strictly inside range
  const monthlyConsistency: MonthlyConsistencyBucket[] = MONTH_SHORT.map((label, monthIndex) => ({
    monthIndex,
    label,
    count: 0,
    recordedDays: 0,
    activeDays: 0,
    activeRatioPct: null,
  }));

  let sumContributions = 0;
  let activeDays = 0;
  let weekdayTotal = 0;
  let weekendTotal = 0;
  let weekdayDays = 0;
  let weekendDays = 0;
  let mostActiveDay: { date: string; count: number } | null = null;

  const weekdayStats = WEEKDAY_FULL.map((label) => ({
    label,
    recordedDays: 0,
    activeDays: 0,
  }));

  const distCounts = [0, 0, 0, 0, 0];

  for (const row of recordedDaysList) {
    sumContributions += row.count;
    const isActive = row.count > 0;
    if (isActive) activeDays += 1;

    if (!mostActiveDay || row.count > mostActiveDay.count) {
      mostActiveDay = { date: row.date, count: row.count };
    }

    const mIdx = Number(row.date.slice(5, 7)) - 1;
    if (mIdx >= 0 && mIdx < 12) {
      monthlyConsistency[mIdx].count += row.count;
      monthlyConsistency[mIdx].recordedDays += 1;
      if (isActive) monthlyConsistency[mIdx].activeDays += 1;
    }

    const wd = weekdayStats[row.weekday];
    if (wd) {
      wd.recordedDays += 1;
      if (isActive) wd.activeDays += 1;
    }

    if (row.weekday === 0 || row.weekday === 6) {
      weekendTotal += row.count;
      weekendDays += 1;
    } else {
      weekdayTotal += row.count;
      weekdayDays += 1;
    }

    if (row.count === 0) distCounts[0] += 1;
    else if (row.count <= 2) distCounts[1] += 1;
    else if (row.count <= 5) distCounts[2] += 1;
    else if (row.count <= 9) distCounts[3] += 1;
    else distCounts[4] += 1;
  }

  for (const bucket of monthlyConsistency) {
    if (bucket.recordedDays > 0) {
      bucket.activeRatioPct = Math.round((bucket.activeDays / bucket.recordedDays) * 100);
    }
  }

  if (mostActiveDay && mostActiveDay.count === 0) {
    mostActiveDay = null;
  }

  const monthsWithRecordedData = monthlyConsistency.filter((m) => m.recordedDays > 0);
  let mostActiveMonth: MonthlyConsistencyBucket | null = null;
  for (const m of monthsWithRecordedData) {
    if (!mostActiveMonth || m.count > mostActiveMonth.count) {
      mostActiveMonth = m;
    }
  }
  if (mostActiveMonth && mostActiveMonth.count === 0) mostActiveMonth = null;

  let mostActiveWeek: WeekActivityBucket | null = null;
  for (const w of weeksWithRecordedData) {
    if (!mostActiveWeek || w.total > mostActiveWeek.total) {
      mostActiveWeek = w;
    }
  }
  if (mostActiveWeek && mostActiveWeek.total === 0) mostActiveWeek = null;

  // Streaks strictly over consecutive recorded calendar days (unrecorded gap breaks streak)
  const activeRuns = computeRuns(recordedDaysList, (c) => c > 0);
  const longestStreakRun = activeRuns
    .slice()
    .sort((a, b) => (b.days !== a.days ? b.days - a.days : b.total - a.total))[0];
  const longestStreak = longestStreakRun
    ? {
        days: longestStreakRun.days,
        startDate: longestStreakRun.startDate,
        endDate: longestStreakRun.endDate,
      }
    : hasCalendarData
      ? { days: 0, startDate: '', endDate: '' }
      : null;

  // Trailing historical-year streak ending at the latest recorded date in range
  let trailingYearStreak: { days: number; asOfDate: string } | null = null;
  if (hasCalendarData) {
    const latest = recordedDaysList[recordedDaysList.length - 1];
    let streak = 0;
    let expectedMs = Date.parse(`${latest.date}T00:00:00Z`);
    for (let i = recordedDaysList.length - 1; i >= 0; i -= 1) {
      const item = recordedDaysList[i];
      const itemMs = Date.parse(`${item.date}T00:00:00Z`);
      if (itemMs !== expectedMs || item.count <= 0) break;
      streak += 1;
      expectedMs -= MS_PER_DAY;
    }
    trailingYearStreak = { days: streak, asOfDate: latest.date };
  }

  // High/low periods & longest inactive period (strictly recorded zero-contribution runs)
  const highActivityPeriods = activeRuns
    .filter((r) => r.days >= 2)
    .sort((a, b) => (b.total !== a.total ? b.total - a.total : b.days - a.days))
    .slice(0, 3);

  const inactiveRuns = computeRuns(recordedDaysList, (c) => c === 0);
  const lowActivityPeriods = inactiveRuns
    .filter((r) => r.days >= 3)
    .sort((a, b) => b.days - a.days)
    .slice(0, 3);
  const longestInactivePeriod =
    inactiveRuns.length > 0
      ? inactiveRuns.slice().sort((a, b) => b.days - a.days)[0]
      : null;

  // Most consistent weekday (requires >= 2 recorded instances of that weekday)
  const eligibleWeekdays = weekdayStats
    .filter((w) => w.recordedDays >= 2 && w.activeDays > 0)
    .map((w) => ({
      label: w.label,
      activeDays: w.activeDays,
      recordedDays: w.recordedDays,
      activeRatePct: Math.round((w.activeDays / w.recordedDays) * 100),
    }))
    .sort((a, b) =>
      b.activeRatePct !== a.activeRatePct
        ? b.activeRatePct - a.activeRatePct
        : b.activeDays - a.activeDays,
    );
  const mostConsistentWeekday = eligibleWeekdays[0] ?? null;

  const totalContributions = hasCalendarData
    ? !isFiltered &&
      isMetricAvailable(oc.calendarTotalContributions) &&
      oc.calendarTotalContributions.value !== null
      ? oc.calendarTotalContributions.value
      : sumContributions
    : null;

  const weekdayTotalPlusWeekend = weekdayTotal + weekendTotal;
  const consistencyScorePct =
    hasCalendarData && recordedDaysCount >= 14
      ? Math.round((activeDays / recordedDaysCount) * 100)
      : null;

  // =========================================================================
  // Repository Intelligence (Created in 2026 vs Pre-2026 / Older Contributed)
  // =========================================================================
  const prsByRepo = new Map<string, number>();
  const issuesByRepo = new Map<string, number>();
  const externalPrs = oc.pullRequests.filter((p) => p.isOwnerAuthored && p.isExternalToOwnerRepo);
  const externalIssues = oc.issues.filter((i) => i.isOwnerAuthored && i.isExternalToOwnerRepo);
  const externalReposSet = new Set<string>();

  for (const pr of oc.pullRequests) {
    if (!pr.repoFullName) continue;
    const key = pr.repoFullName.toLowerCase();
    prsByRepo.set(key, (prsByRepo.get(key) ?? 0) + 1);
    if (pr.isOwnerAuthored && pr.isExternalToOwnerRepo) externalReposSet.add(key);
  }
  for (const issue of oc.issues) {
    if (!issue.repoFullName) continue;
    const key = issue.repoFullName.toLowerCase();
    issuesByRepo.set(key, (issuesByRepo.get(key) ?? 0) + 1);
    if (issue.isOwnerAuthored && issue.isExternalToOwnerRepo) externalReposSet.add(key);
  }

  const createdKeys = new Set<string>();
  const creationTimeline: MonthlyBucket[] = MONTH_SHORT.map((label, monthIndex) => ({
    monthIndex,
    label,
    count: 0,
  }));

  const createdIn2026: AnalyzedRepositoryRow[] = oc.repositories
    .filter((r) => typeof r.createdAt === 'string' && r.createdAt.startsWith('2026-'))
    .map((r) => {
      const key = r.fullName.toLowerCase();
      createdKeys.add(key);
      const mIdx = Number(r.createdAt.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) creationTimeline[mIdx].count += 1;
      const prsIn2026 = prsByRepo.get(key) ?? 0;
      const issuesIn2026 = issuesByRepo.get(key) ?? 0;
      return {
        fullName: r.fullName,
        name: r.name,
        url: r.url,
        description: r.description ?? null,
        primaryLanguage: r.primaryLanguage,
        createdAt: r.createdAt,
        origin: 'created-2026' as const,
        prsIn2026,
        issuesIn2026,
        totalActivityRecords2026: prsIn2026 + issuesIn2026,
        starsCurrentSnapshot:
          typeof r.stargazersCount === 'number' ? r.stargazersCount : null,
        forksCurrentSnapshot: typeof r.forksCount === 'number' ? r.forksCount : null,
      };
    });

  const olderRepoKeys = new Set<string>();
  for (const key of prsByRepo.keys()) {
    if (!createdKeys.has(key)) olderRepoKeys.add(key);
  }
  for (const key of issuesByRepo.keys()) {
    if (!createdKeys.has(key)) olderRepoKeys.add(key);
  }

  const olderContributedIn2026: AnalyzedRepositoryRow[] = Array.from(olderRepoKeys).map((key) => {
    const prsIn2026 = prsByRepo.get(key) ?? 0;
    const issuesIn2026 = issuesByRepo.get(key) ?? 0;
    const shortName = key.includes('/') ? key.split('/').slice(1).join('/') : key;
    return {
      fullName: key,
      name: shortName,
      url: `https://github.com/${key}`,
      description: 'Contributed in 2026 via verified PR or issue activity (created prior to 2026 or external).',
      primaryLanguage: null,
      createdAt: null,
      origin: 'older-or-external' as const,
      prsIn2026,
      issuesIn2026,
      totalActivityRecords2026: prsIn2026 + issuesIn2026,
      starsCurrentSnapshot: null,
      forksCurrentSnapshot: null,
    };
  });

  const mostActiveRepositories = [...createdIn2026, ...olderContributedIn2026]
    .filter((r) => r.totalActivityRecords2026 > 0)
    .sort((a, b) =>
      b.totalActivityRecords2026 !== a.totalActivityRecords2026
        ? b.totalActivityRecords2026 - a.totalActivityRecords2026
        : a.name.localeCompare(b.name),
    )
    .slice(0, 8);

  const created2026Records = createdIn2026.reduce((s, r) => s + r.totalActivityRecords2026, 0);
  const olderOrExternalRecords = olderContributedIn2026.reduce(
    (s, r) => s + r.totalActivityRecords2026,
    0,
  );
  const languages = analyzeLanguageIdentity(oc.repositories);

  // =========================================================================
  // Collaboration Intelligence
  // =========================================================================
  const prSearchAvailable = isMetricAvailable(oc.pullRequestsOpened);
  const issueSearchAvailable = isMetricAvailable(oc.issuesOpened);

  const collaboration = {
    pullRequestsOpened: isMetricAvailable(oc.pullRequestsOpened)
      ? oc.pullRequestsOpened.value
      : null,
    pullRequestsMerged: isMetricAvailable(oc.pullRequestsMerged)
      ? oc.pullRequestsMerged.value
      : null,
    pullRequestsReviewed: isMetricAvailable(oc.codeReviewsSubmitted)
      ? oc.codeReviewsSubmitted.value
      : null,
    issuesOpened: isMetricAvailable(oc.issuesOpened) ? oc.issuesOpened.value : null,
    issuesClosed: isMetricAvailable(oc.issuesClosed) ? oc.issuesClosed.value : null,
    externalPullRequestsAuthored: prSearchAvailable ? externalPrs.length : null,
    externalIssuesAuthored: issueSearchAvailable ? externalIssues.length : null,
    externalReposContributedCount:
      prSearchAvailable || issueSearchAvailable ? externalReposSet.size : null,
    externalPullRequestsReceived: isMetricAvailable(
      report.repositoryReceivedActivity.externalPullRequestsOpened,
    )
      ? report.repositoryReceivedActivity.externalPullRequestsOpened.value
      : null,
    externalIssuesReceived: isMetricAvailable(
      report.repositoryReceivedActivity.externalIssuesOpened,
    )
      ? report.repositoryReceivedActivity.externalIssuesOpened.value
      : null,
    publicOrgContributions: {
      availability: 'unavailable' as const,
      value: null,
      note: 'Public organization-level breakdown is unavailable under the current read:user OAuth scope.',
    },
  };

  // =========================================================================
  // Developer Growth Insights (strictly evidence-based)
  // =========================================================================
  const growthInsights: GrowthInsightItem[] = [];
  if (mostActiveMonth) {
    growthInsights.push({
      id: 'productive-month',
      category: 'Momentum',
      title: `Peak Month: ${mostActiveMonth.label}`,
      detail: `${mostActiveMonth.label} produced your highest recorded contribution volume inside the selected 2026 range.`,
      evidence: `${mostActiveMonth.count} contributions · ${mostActiveMonth.activeDays}/${mostActiveMonth.recordedDays} active days`,
    });
  }
  if (mostActiveWeek) {
    growthInsights.push({
      id: 'strongest-week',
      category: 'Sprint',
      title: `Strongest Week: ${mostActiveWeek.label}`,
      detail: 'Your most concentrated single week of recorded GitHub contributions.',
      evidence: `${mostActiveWeek.total} contributions across ${mostActiveWeek.activeDays} active days`,
    });
  }
  if (mostConsistentWeekday) {
    growthInsights.push({
      id: 'consistent-weekday',
      category: 'Cadence',
      title: `Most Consistent Day: ${mostConsistentWeekday.label}`,
      detail: `You contributed on ${mostConsistentWeekday.activeRatePct}% of recorded ${mostConsistentWeekday.label}s in this 2026 range.`,
      evidence: `${mostConsistentWeekday.activeDays} of ${mostConsistentWeekday.recordedDays} recorded ${mostConsistentWeekday.label}s active`,
    });
  }
  if (mostActiveRepositories.length > 0) {
    const top = mostActiveRepositories[0];
    growthInsights.push({
      id: 'most-active-repo',
      category: 'Repository',
      title: `Most Active Repo: ${top.name}`,
      detail:
        top.origin === 'created-2026'
          ? 'A new 2026 repository anchored your verified PR and issue activity.'
          : 'An existing or external repository drove your highest verified PR and issue count.',
      evidence: `${top.prsIn2026} ${top.prsIn2026 === 1 ? 'PR' : 'PRs'} · ${top.issuesIn2026} ${top.issuesIn2026 === 1 ? 'issue' : 'issues'} verified in 2026`,
    });
  }
  if (languages.languageDiversity > 0) {
    growthInsights.push({
      id: 'language-diversity',
      category: 'Stack',
      title: `${languages.languageDiversity} Detected ${languages.languageDiversity === 1 ? 'Language' : 'Languages'}`,
      detail: languages.topLanguage
        ? `${languages.topLanguage} led detected source code inside public 2026 repositories.`
        : 'Languages detected from public 2026 repository metadata.',
      evidence: `Analyzed across ${languages.totalReposAnalyzed} public 2026 ${languages.totalReposAnalyzed === 1 ? 'repo' : 'repos'}`,
    });
  }
  if (createdIn2026.length > 0) {
    growthInsights.push({
      id: 'project-building',
      category: 'Creation',
      title: `${createdIn2026.length} New Public ${createdIn2026.length === 1 ? 'Repository' : 'Repositories'}`,
      detail:
        olderContributedIn2026.length > 0
          ? `Balanced new launches (${createdIn2026.length}) with ongoing contributions to ${olderContributedIn2026.length} pre-2026 or external ${olderContributedIn2026.length === 1 ? 'repo' : 'repos'}.`
          : 'All verified 2026 repository activity centered on newly created 2026 projects.',
      evidence: 'Filtered strictly to 2026 UTC creation dates',
    });
  }

  // =========================================================================
  // Data Completeness & API Limitations
  // =========================================================================
  const categories: CompletenessCategory[] = [
    {
      id: 'commits',
      label: 'Commit Contributions',
      availability: oc.commits.availability,
      source: oc.commits.source,
      note: oc.commits.note ?? 'Public commit contributions inside 2026 UTC.',
    },
    {
      id: 'calendar',
      label: 'Contribution Calendar',
      availability:
        oc.calendarTotalContributions.availability === 'unavailable'
          ? 'unavailable'
          : unrecordedDaysInRange > 0 && !isFiltered
            ? 'partial'
            : oc.calendarTotalContributions.availability,
      source: oc.calendarTotalContributions.source,
      note: `${recordedDaysCount}/${totalCalendarDaysInRange} days recorded in selected range.`,
    },
    {
      id: 'prs-opened',
      label: 'Pull Requests Opened',
      availability: oc.pullRequestsOpened.availability,
      source: oc.pullRequestsOpened.source,
      note: oc.pullRequestsOpened.note ?? 'Public PRs authored inside 2026 UTC.',
    },
    {
      id: 'prs-merged',
      label: 'Pull Requests Merged',
      availability: oc.pullRequestsMerged.availability,
      source: oc.pullRequestsMerged.source,
      note: oc.pullRequestsMerged.note ?? 'Verified mergedAt timestamps inside 2026 UTC.',
    },
    {
      id: 'reviews',
      label: 'Code Reviews Submitted',
      availability: oc.codeReviewsSubmitted.availability,
      source: oc.codeReviewsSubmitted.source,
      note: oc.codeReviewsSubmitted.note ?? 'Public pull request reviews in 2026 UTC.',
    },
    {
      id: 'issues-opened',
      label: 'Issues Opened',
      availability: oc.issuesOpened.availability,
      source: oc.issuesOpened.source,
      note: oc.issuesOpened.note ?? 'Public issues authored inside 2026 UTC.',
    },
    {
      id: 'issues-closed',
      label: 'Issues Closed',
      availability: oc.issuesClosed.availability,
      source: oc.issuesClosed.source,
      note: oc.issuesClosed.note ?? 'Public issues closed inside 2026 UTC.',
    },
    {
      id: 'repos-created',
      label: 'Repositories Created',
      availability: oc.repositoriesCreated.availability,
      source: oc.repositoriesCreated.source,
      note: oc.repositoriesCreated.note ?? 'Public repositories with 2026 UTC created_at.',
    },
    {
      id: 'external',
      label: 'External Contributions',
      availability: prSearchAvailable || issueSearchAvailable ? 'partial' : 'unavailable',
      source: 'GitHub REST Search API',
      note: 'Derived from returned public PR and issue search records.',
    },
    {
      id: 'orgs',
      label: 'Public Organization Breakdown',
      availability: 'unavailable',
      source: 'Not queried (read:user scope)',
      note: 'Organization-level breakdown requires broader scope or dedicated org endpoints.',
    },
  ];

  const availableCount = categories.filter((c) => c.availability === 'available').length;
  const partialCount = categories.filter((c) => c.availability === 'partial').length;
  const unavailableCount = categories.filter((c) => c.availability === 'unavailable').length;
  const coveragePct = Math.round(((availableCount + partialCount) / categories.length) * 100);

  const limitations: string[] = [];
  if (oc.totalRestrictedContributionsExcluded) {
    limitations.push('Private/restricted contributions are excluded under read:user OAuth scope.');
  }
  if (!report.validation.paginationCompletedAll) {
    limitations.push('One or more paginated REST endpoints stopped before exhausting all pages.');
  }
  if (unrecordedDaysInRange > 0) {
    limitations.push(
      `${unrecordedDaysInRange} calendar day(s) in this range were not returned by the API and are excluded from averages and streaks.`,
    );
  }
  limitations.push('Profile follower/repo counts and repository star/fork counts are current live snapshots, not historical 2026 values.');
  limitations.push('Language bytes reflect detected repository code for up to 12 public 2026 repos when rate limits allow.');

  return {
    dateRange,
    isFiltered,
    contributionStats: {
      hasCalendarData,
      recordedDays: recordedDaysCount,
      unrecordedDaysInRange,
      totalContributions,
      dailyAverage: hasCalendarData ? round1(sumContributions / recordedDaysCount) : null,
      weeklyAverage:
        hasCalendarData && weeksWithRecordedData.length > 0
          ? round1(sumContributions / weeksWithRecordedData.length)
          : null,
      monthlyAverage:
        hasCalendarData && monthsWithRecordedData.length > 0
          ? round1(sumContributions / monthsWithRecordedData.length)
          : null,
      mostActiveDay,
      mostActiveWeek,
      mostActiveMonth,
      activeDays: hasCalendarData ? activeDays : null,
      longestStreak,
      trailingYearStreak,
    },
    patterns: {
      weekdayVsWeekend: {
        weekdayTotal,
        weekendTotal,
        weekdayDays,
        weekendDays,
        weekdayAvg: weekdayDays > 0 ? round1(weekdayTotal / weekdayDays) : null,
        weekendAvg: weekendDays > 0 ? round1(weekendTotal / weekendDays) : null,
        weekdaySharePct:
          weekdayTotalPlusWeekend > 0
            ? Math.round((weekdayTotal / weekdayTotalPlusWeekend) * 100)
            : null,
        weekendSharePct:
          weekdayTotalPlusWeekend > 0
            ? Math.round((weekendTotal / weekdayTotalPlusWeekend) * 100)
            : null,
      },
      monthlyConsistency,
      weeklyBuckets,
      maxWeeklyTotal,
      distributionBuckets: [
        { label: '0', min: 0, max: 0, days: distCounts[0] },
        { label: '1–2', min: 1, max: 2, days: distCounts[1] },
        { label: '3–5', min: 3, max: 5, days: distCounts[2] },
        { label: '6–9', min: 6, max: 9, days: distCounts[3] },
        { label: '10+', min: 10, max: null, days: distCounts[4] },
      ],
      highActivityPeriods,
      lowActivityPeriods,
      longestInactivePeriod,
      mostConsistentWeekday,
      consistencyScorePct,
      consistencyFormulaNote:
        consistencyScorePct !== null
          ? `Active-Day Rate: ${activeDays} active days ÷ ${recordedDaysCount} recorded UTC days (${consistencyScorePct}%).`
          : 'Requires at least 14 recorded UTC calendar days to compute an active-day rate.',
      disclaimer:
        'Contribution activity counts recorded GitHub events and does not represent coding hours or effort.',
    },
    repositoryIntelligence: {
      createdIn2026,
      olderContributedIn2026,
      mostActiveRepositories,
      creationTimeline,
      languageDiversity: languages.languageDiversity,
      activityDistribution: {
        created2026Records,
        olderOrExternalRecords,
        totalRecords: created2026Records + olderOrExternalRecords,
      },
      languages,
    },
    collaboration,
    growthInsights,
    completeness: {
      categories,
      availableCount,
      partialCount,
      unavailableCount,
      coveragePct,
      coverageFormulaNote: `Category coverage: ${availableCount + partialCount} of ${categories.length} tracked categories returned (available or partial).`,
      limitations,
      collectedAtIso: report.collectedAtIso,
    },
  };
}
