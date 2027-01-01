import type {
  GitHubAccountInfo,
  GitHubActivityReport,
} from '../../server/githubTypes';
import {
  buildDeepAnalytics,
  type DeepAnalyticsReport,
} from './deepAnalytics';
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
import {
  deriveRewindInsights,
  isMetricAvailable,
  type RewindInsights,
} from './rewindInsights';

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

export interface StoryChapterNarrative {
  id: string;
  chapterNumber: number;
  label: string;
  title: string;
  narrative: string;
  statLabel: string;
  statValue: string;
  evidence: string;
  source: string;
  isAvailable: boolean;
}

export interface AiInsightCard {
  id: string;
  category: string;
  title: string;
  headline: string;
  detail: string;
  evidence: string;
  source: string;
  available: boolean;
}

export interface PersonalityEvolutionTrait {
  id: string;
  title: string;
  description: string;
  thresholdRule: string;
  evidence: string;
}

export interface RepoTimelineMilestone {
  id: string;
  name: string;
  fullName: string;
  url: string;
  description: string | null;
  primaryLanguage: string | null;
  createdAtDate: string; // YYYY-MM-DD (2026 UTC)
  monthLabel: string;
  isFork: boolean;
  prsIn2026: number;
  issuesIn2026: number;
  totalActivityRecords2026: number;
  starsCurrentSnapshot: number | null;
  forksCurrentSnapshot: number | null;
}

export interface FinalRewindSummary {
  heading: 'THIS WAS YOUR 2026 IN CODE.';
  displayName: string;
  login: string;
  avatarUrl: string | null;
  profileUrl: string;
  totalContributions: string;
  totalCommits: string;
  topLanguage: string;
  mostActiveRepository: string;
  biggestMilestone: string;
  developerIdentity: string;
  traitTitles: string[];
  closingLine: string;
}

export interface DeveloperStoryPackage {
  generationMode: 'local-deterministic';
  disclosure: string;
  status: 'ready' | 'zero' | 'insufficient';
  reportingWindow: 'January 1 – December 31, 2026 (UTC)';
  introduction: string;
  chapters: StoryChapterNarrative[];
  insights: AiInsightCard[];
  evolution: {
    status: 'derived' | 'zero' | 'insufficient';
    primaryTitle: string;
    summary: string;
    traits: PersonalityEvolutionTrait[];
  };
  repositoryTimeline: RepoTimelineMilestone[];
  achievements: VerifiedAchievement[];
  finalReveal: FinalRewindSummary;
  sourceSnapshotIso: string;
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

function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}

function formatDateRange(start: string, end: string): string {
  return start === end ? start : `${start} to ${end}`;
}

/**
 * Pure, deterministic, evidence-grounded story & developer intelligence generator.
 * Separates verified 2026 analytics from narrative prose without requiring external paid AI APIs.
 * Never fabricates statistics, personal feelings, mental states, or non-2026 activity.
 */
export function buildDeveloperStoryPackage(
  report: GitHubActivityReport,
  connectedAccount: GitHubAccountInfo | null,
  providedInsights?: RewindInsights | null,
  providedDeepAnalytics?: DeepAnalyticsReport | null,
): DeveloperStoryPackage {
  const insights = providedInsights ?? deriveRewindInsights(report);
  const deep = providedDeepAnalytics ?? buildDeepAnalytics(report);
  const oc = report.ownerContributions;
  const profile = report.targetProfile ?? connectedAccount;

  const login = profile?.login ?? report.targetUsername;
  const displayName = profile?.name?.trim() || `@${login}`;
  const avatarUrl = profile?.avatarUrl ?? null;
  const profileUrl = profile?.profileUrl ?? `https://github.com/${encodeURIComponent(login)}`;

  const languages: LanguageIdentity = deep.repositoryIntelligence.languages ?? analyzeLanguageIdentity(oc.repositories);
  const repoHighlights: RepositoryHighlight[] = selectRepositoryHighlights(report);
  const personality: PersonalityAnalysis = analyzeDeveloperPersonality(report, insights, languages);
  const achievements: VerifiedAchievement[] = deriveVerifiedAchievements(
    report,
    insights,
    languages,
    repoHighlights,
  );

  // Strict 2026 UTC calendar days sorted ascending
  const calendar2026 = oc.calendarDays
    .filter((d) => /^2026-\d{2}-\d{2}$/.test(d.date))
    .map((d) => ({ date: d.date, count: Math.max(0, Math.floor(d.count)) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const firstActiveDay = calendar2026.find((d) => d.count > 0) ?? null;
  const lastActiveDay =
    calendar2026.length > 0
      ? [...calendar2026].reverse().find((d) => d.count > 0) ?? null
      : null;

  const totalContributionsVal = deep.contributionStats.totalContributions;
  const commitsVal = isMetricAvailable(oc.commits) ? oc.commits.value! : null;
  const prsOpenedVal = isMetricAvailable(oc.pullRequestsOpened) ? oc.pullRequestsOpened.value! : null;
  const prsMergedVal = isMetricAvailable(oc.pullRequestsMerged) ? oc.pullRequestsMerged.value! : null;
  const reviewsVal = isMetricAvailable(oc.codeReviewsSubmitted) ? oc.codeReviewsSubmitted.value! : null;
  const issuesOpenedVal = isMetricAvailable(oc.issuesOpened) ? oc.issuesOpened.value! : null;
  const issuesClosedVal = isMetricAvailable(oc.issuesClosed) ? oc.issuesClosed.value! : null;
  const reposCreatedVal = isMetricAvailable(oc.repositoriesCreated)
    ? oc.repositoriesCreated.value!
    : null;

  const status: DeveloperStoryPackage['status'] =
    personality.status === 'insufficient'
      ? 'insufficient'
      : personality.status === 'zero'
        ? 'zero'
        : 'ready';

  // Chronological 2026 repository creation timeline
  const prsByRepo = new Map<string, number>();
  const issuesByRepo = new Map<string, number>();
  for (const pr of oc.pullRequests) {
    if (!pr.repoFullName) continue;
    const key = pr.repoFullName.toLowerCase();
    prsByRepo.set(key, (prsByRepo.get(key) ?? 0) + 1);
  }
  for (const issue of oc.issues) {
    if (!issue.repoFullName) continue;
    const key = issue.repoFullName.toLowerCase();
    issuesByRepo.set(key, (issuesByRepo.get(key) ?? 0) + 1);
  }

  const repositoryTimeline: RepoTimelineMilestone[] = oc.repositories
    .filter((r) => typeof r.createdAt === 'string' && r.createdAt.startsWith('2026-'))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((r) => {
      const key = r.fullName.toLowerCase();
      const prsIn2026 = prsByRepo.get(key) ?? 0;
      const issuesIn2026 = issuesByRepo.get(key) ?? 0;
      const mIdx = Number(r.createdAt.slice(5, 7)) - 1;
      return {
        id: r.id,
        name: r.name,
        fullName: r.fullName,
        url: r.url,
        description: r.description ?? null,
        primaryLanguage: r.primaryLanguage,
        createdAtDate: r.createdAt.slice(0, 10),
        monthLabel: mIdx >= 0 && mIdx < 12 ? MONTH_SHORT[mIdx] : '2026',
        isFork: r.isFork,
        prsIn2026,
        issuesIn2026,
        totalActivityRecords2026: prsIn2026 + issuesIn2026,
        starsCurrentSnapshot:
          typeof r.stargazersCount === 'number' ? r.stargazersCount : null,
        forksCurrentSnapshot: typeof r.forksCount === 'number' ? r.forksCount : null,
      };
    });

  // Multi-trait Developer Personality Evolution (only verified traits allowed)
  const traits: PersonalityEvolutionTrait[] = [];
  if (status === 'ready') {
    const activeDays = deep.contributionStats.activeDays ?? 0;
    const longestStreak = deep.contributionStats.longestStreak?.days ?? 0;
    const consistencyPct = deep.patterns.consistencyScorePct;
    if (longestStreak >= 7 || activeDays >= 60 || (consistencyPct !== null && consistencyPct >= 50)) {
      traits.push({
        id: 'consistent-builder',
        title: 'Consistent Builder',
        description: 'Returned repeatedly across consecutive weeks of the 2026 UTC calendar.',
        thresholdRule: 'Longest streak ≥ 7 days, ≥ 60 active days, or ≥ 50% active-day rate',
        evidence: `${activeDays} active days · ${longestStreak}-day longest streak${consistencyPct !== null ? ` · ${consistencyPct}% active-day rate` : ''}`,
      });
    }

    const createdCount = deep.repositoryIntelligence.createdIn2026.length;
    if ((reposCreatedVal !== null && reposCreatedVal >= 3) || createdCount >= 3) {
      const effectiveCreated = reposCreatedVal ?? createdCount;
      traits.push({
        id: 'project-architect',
        title: 'Project Architect',
        description: 'Launched multiple dedicated public repositories inside 2026 UTC.',
        thresholdRule: '≥ 3 public repositories created inside 2026 UTC',
        evidence: `${effectiveCreated} public ${plural(effectiveCreated, 'repository', 'repositories')} created in 2026`,
      });
    }

    const externalRepos = deep.collaboration.externalReposContributedCount ?? 0;
    if (externalRepos >= 1) {
      traits.push({
        id: 'open-source-explorer',
        title: 'Open Source Explorer',
        description: 'Contributed verified public pull requests or issues outside owned repositories.',
        thresholdRule: '≥ 1 verified external repository contribution in 2026 UTC',
        evidence: `${externalRepos} external ${plural(externalRepos, 'repository', 'repositories')} (${deep.collaboration.externalPullRequestsAuthored ?? 0} PRs, ${deep.collaboration.externalIssuesAuthored ?? 0} issues)`,
      });
    }

    if (languages.languageDiversity >= 2) {
      traits.push({
        id: 'multi-language-developer',
        title: 'Multi-Language Developer',
        description: 'Maintained code across multiple detected programming languages in 2026 repositories.',
        thresholdRule: '≥ 2 distinct languages detected across public 2026 repositories',
        evidence: `${languages.languageDiversity} languages (${languages.distribution.slice(0, 3).map((l) => l.language).join(', ')})`,
      });
    }

    if ((reviewsVal ?? 0) >= 2 || ((prsOpenedVal ?? 0) >= 3 && (prsMergedVal ?? 0) >= 2)) {
      traits.push({
        id: 'collaborative-developer',
        title: 'Collaborative Developer',
        description: 'Engaged in pull request workflows and code review activity.',
        thresholdRule: '≥ 2 code reviews submitted, or ≥ 3 PRs opened with ≥ 2 merged',
        evidence: `${prsOpenedVal ?? 0} PRs opened · ${prsMergedVal ?? 0} merged · ${reviewsVal ?? 0} code reviews`,
      });
    }

    if ((issuesClosedVal ?? 0) >= 3 && insights.issueCloseRatePct !== null && insights.issueCloseRatePct >= 50) {
      traits.push({
        id: 'issue-resolver',
        title: 'Issue Resolver',
        description: 'Closed at least half of verified public issues opened inside 2026 UTC.',
        thresholdRule: '≥ 3 issues closed with ≥ 50% close rate',
        evidence: `${issuesClosedVal} of ${issuesOpenedVal ?? issuesClosedVal} issues closed (${insights.issueCloseRatePct}%)`,
      });
    }
  }

  const evolutionSummary =
    status === 'insufficient'
      ? 'Not enough verified 2026 GitHub metrics were returned to identify personality traits.'
      : status === 'zero'
        ? 'All available public 2026 counters returned zero, so no personality traits are assigned.'
        : traits.length > 0
          ? `Verified 2026 data supports ${traits.length} distinct engineering ${plural(traits.length, 'characteristic')}.`
          : 'Activity was recorded in 2026 UTC, though no multi-trait threshold was met yet.';

  // 7 Grounded Narrative Chapters
  const recordedMonths = deep.patterns.monthlyConsistency.filter((m) => m.recordedDays > 0);
  const firstRecordedMonth = recordedMonths[0] ?? null;
  const lastRecordedMonth =
    recordedMonths.length > 0 ? recordedMonths[recordedMonths.length - 1] : null;
  const peakMonth = deep.contributionStats.mostActiveMonth;
  const peakWeek = deep.contributionStats.mostActiveWeek;
  const longestStreak = deep.contributionStats.longestStreak;
  const mostActiveRepo = deep.repositoryIntelligence.mostActiveRepositories[0] ?? null;
  const firstRepo = repositoryTimeline[0] ?? null;

  const chapters: StoryChapterNarrative[] = [
    {
      id: 'story-start',
      chapterNumber: 1,
      label: 'Opening',
      title: 'How 2026 Began',
      narrative: firstActiveDay
        ? `The first recorded public contribution for @${login} in 2026 UTC appeared on ${firstActiveDay.date} with ${firstActiveDay.count} ${plural(firstActiveDay.count, 'contribution')}.${firstRepo ? ` The earliest new public repository of the year, ${firstRepo.name}, was created on ${firstRepo.createdAtDate}.` : ''}`
        : deep.contributionStats.hasCalendarData
          ? `The 2026 UTC contribution calendar returned ${calendar2026.length} recorded days with zero active public contributions at the start of the window.`
          : 'Contribution calendar data was unavailable for this session, so the opening active date inside 2026 UTC cannot be verified.',
      statLabel: 'First Active UTC Day',
      statValue: firstActiveDay
        ? firstActiveDay.date
        : deep.contributionStats.hasCalendarData
          ? 'None recorded'
          : 'Unavailable',
      evidence: firstActiveDay
        ? `${firstActiveDay.count} ${plural(firstActiveDay.count, 'contribution')} on ${firstActiveDay.date} UTC`
        : 'No verified active opening day in 2026 UTC',
      source: 'GitHub GraphQL contributionCalendar',
      isAvailable: Boolean(firstActiveDay || deep.contributionStats.hasCalendarData),
    },
    {
      id: 'story-evolution',
      chapterNumber: 2,
      label: 'Evolution',
      title: 'How Activity Evolved',
      narrative:
        recordedMonths.length >= 2 && totalContributionsVal !== null
          ? `Across ${recordedMonths.length} recorded UTC months in 2026, output averaged ${deep.contributionStats.monthlyAverage ?? 0} contributions per month (${deep.contributionStats.dailyAverage ?? 0} per recorded day). Recorded volume moved from ${firstRecordedMonth!.count} in ${firstRecordedMonth!.label} to ${lastRecordedMonth!.count} in ${lastRecordedMonth!.label}.`
          : totalContributionsVal !== null
            ? `Verified calendar data covers ${calendar2026.length} UTC day(s) totaling ${NUMBER_FORMATTER.format(totalContributionsVal)} contributions.`
            : 'Monthly evolution could not be computed because contribution calendar days were unavailable.',
      statLabel: 'Monthly Average',
      statValue:
        deep.contributionStats.monthlyAverage !== null
          ? `${deep.contributionStats.monthlyAverage}`
          : 'Unavailable',
      evidence:
        recordedMonths.length >= 2
          ? `${firstRecordedMonth!.label}: ${firstRecordedMonth!.count} → ${lastRecordedMonth!.label}: ${lastRecordedMonth!.count}`
          : `${calendar2026.length} recorded UTC days`,
      source: 'GitHub GraphQL contributionCalendar',
      isAvailable: totalContributionsVal !== null,
    },
    {
      id: 'story-milestones',
      chapterNumber: 3,
      label: 'Milestones',
      title: 'Verified Milestones Reached',
      narrative:
        achievements.length > 0
          ? `Verified 2026 data unlocked ${achievements.length} concrete ${plural(achievements.length, 'milestone')}, led by "${achievements[0].title}" (${achievements[0].evidence}).${longestStreak && longestStreak.days >= 2 ? ` Your longest consecutive active run reached ${longestStreak.days} days (${formatDateRange(longestStreak.startDate, longestStreak.endDate)}).` : ''}`
          : status === 'insufficient'
            ? 'Insufficient API metrics were returned to verify milestone thresholds.'
            : 'No milestone thresholds were crossed in the returned public 2026 dataset.',
      statLabel: 'Verified Milestones',
      statValue: status === 'insufficient' ? 'Unavailable' : String(achievements.length),
      evidence:
        achievements.length > 0
          ? achievements.slice(0, 2).map((a) => a.title).join(' · ')
          : 'No unverified milestones added',
      source: 'Aggregated verified GitHub 2026 API metrics',
      isAvailable: status !== 'insufficient',
    },
    {
      id: 'story-peak',
      chapterNumber: 4,
      label: 'Peak Window',
      title: 'Strongest Development Period',
      narrative: peakMonth
        ? `${peakMonth.label} 2026 recorded the highest monthly contribution volume with ${NUMBER_FORMATTER.format(peakMonth.count)} contributions across ${peakMonth.activeDays} active days.${peakWeek ? ` The single busiest week ran ${peakWeek.label} (${peakWeek.total} contributions across ${peakWeek.activeDays} active days).` : ''}`
        : deep.contributionStats.hasCalendarData
          ? 'No single peak month stood out because recorded public activity remained at zero.'
          : 'Peak period cannot be determined without returned 2026 calendar days.',
      statLabel: 'Peak Month',
      statValue: peakMonth
        ? `${peakMonth.label} (${peakMonth.count})`
        : deep.contributionStats.hasCalendarData
          ? 'None (0)'
          : 'Unavailable',
      evidence: peakWeek
        ? `Peak week: ${peakWeek.label} · ${peakWeek.total} contributions`
        : peakMonth
          ? `${peakMonth.activeDays}/${peakMonth.recordedDays} active days in ${peakMonth.label}`
          : 'Calendar peak unavailable',
      source: 'GitHub GraphQL contributionCalendar',
      isAvailable: Boolean(peakMonth),
    },
    {
      id: 'story-languages',
      chapterNumber: 5,
      label: 'Craft',
      title: 'Programming Interests & Stack',
      narrative:
        languages.languageDiversity > 0 && languages.topLanguage
          ? `${languages.topLanguage} accounted for the largest detected share inside public repositories created in 2026 across ${languages.languageDiversity} ${plural(languages.languageDiversity, 'language')}. Note that language bytes reflect detected repository code rather than coding hours.`
          : 'No programming languages were detected inside public repositories created in 2026 UTC.',
      statLabel: 'Detected Languages',
      statValue: languages.languageDiversity > 0 ? String(languages.languageDiversity) : 'Unavailable',
      evidence:
        languages.distribution.length > 0
          ? languages.distribution.slice(0, 3).map((l) => l.language).join(' · ')
          : 'No public 2026 repo language records',
      source: languages.hasByteBreakdown ? 'GitHub REST /languages API' : 'GitHub REST Repositories API',
      isAvailable: languages.languageDiversity > 0,
    },
    {
      id: 'story-repos',
      chapterNumber: 6,
      label: 'Repositories',
      title: 'Major Repository Achievements',
      narrative:
        repositoryTimeline.length > 0 || mostActiveRepo
          ? `${repositoryTimeline.length} public ${plural(repositoryTimeline.length, 'repository', 'repositories')} were created during 2026 UTC.${deep.repositoryIntelligence.olderContributedIn2026.length > 0 ? ` Activity also extended to ${deep.repositoryIntelligence.olderContributedIn2026.length} pre-2026 or external ${plural(deep.repositoryIntelligence.olderContributedIn2026.length, 'repository', 'repositories')}.` : ''}${mostActiveRepo ? ` ${mostActiveRepo.name} led verified PR/issue activity with ${mostActiveRepo.totalActivityRecords2026} ${plural(mostActiveRepo.totalActivityRecords2026, 'record')}.` : ''}`
          : 'No public repositories created in 2026 UTC or repository-attributed PR/issue records were returned.',
      statLabel: 'Repos Created (2026)',
      statValue: reposCreatedVal !== null ? String(reposCreatedVal) : 'Unavailable',
      evidence: mostActiveRepo
        ? `Top active: ${mostActiveRepo.name} (${mostActiveRepo.prsIn2026} ${plural(mostActiveRepo.prsIn2026, 'PR')}, ${mostActiveRepo.issuesIn2026} ${plural(mostActiveRepo.issuesIn2026, 'issue')})`
        : `${repositoryTimeline.length} created inside 2026 UTC`,
      source: 'GitHub REST Repositories & Search API',
      isAvailable: reposCreatedVal !== null || mostActiveRepo !== null,
    },
    {
      id: 'story-close',
      chapterNumber: 7,
      label: 'Closing',
      title: 'How the Year Concluded',
      narrative: lastActiveDay
        ? `The latest recorded active contribution in this 2026 UTC snapshot landed on ${lastActiveDay.date} (${lastActiveDay.count} ${plural(lastActiveDay.count, 'contribution')}).${deep.contributionStats.trailingYearStreak ? ` The trailing-year streak as of ${deep.contributionStats.trailingYearStreak.asOfDate} stood at ${deep.contributionStats.trailingYearStreak.days} ${plural(deep.contributionStats.trailingYearStreak.days, 'day')}.` : ''} Private contributions outside the read:user scope remain excluded.`
        : deep.contributionStats.hasCalendarData
          ? 'The returned 2026 UTC calendar days recorded zero active public contributions through the end of the snapshot.'
          : 'Closing active date cannot be verified because contribution calendar data was unavailable.',
      statLabel: 'Latest Active UTC Day',
      statValue: lastActiveDay
        ? lastActiveDay.date
        : deep.contributionStats.hasCalendarData
          ? 'None recorded'
          : 'Unavailable',
      evidence: deep.contributionStats.trailingYearStreak
        ? `Trailing streak: ${deep.contributionStats.trailingYearStreak.days} ${plural(deep.contributionStats.trailingYearStreak.days, 'day')} as of ${deep.contributionStats.trailingYearStreak.asOfDate}`
        : 'Read-only public 2026 UTC window',
      source: 'GitHub GraphQL contributionCalendar',
      isAvailable: Boolean(lastActiveDay || deep.contributionStats.hasCalendarData),
    },
  ];

  // 7 Required AI-Powered Intelligence Cards (every card backed by explicit evidence)
  const wd = deep.patterns.weekdayVsWeekend;
  const biggestAchievement =
    achievements.find((a) => a.category === 'Milestone') ??
    achievements.find((a) => a.category === 'Consistency') ??
    achievements[0] ??
    null;
  const uniqueAchievement =
    achievements.find((a) => a.id === 'polyglot-2026') ??
    achievements.find((a) => a.id === 'code-reviewer-2026') ??
    achievements.find((a) => a.id === 'most-active-repo-2026') ??
    achievements[achievements.length - 1] ??
    null;

  const insightCards: AiInsightCard[] = [
    {
      id: 'habit',
      category: 'Development Habit',
      title: 'Strongest Development Habit',
      headline: deep.patterns.mostConsistentWeekday
        ? `${deep.patterns.mostConsistentWeekday.label} Consistency`
        : wd.weekdaySharePct !== null && wd.weekendSharePct !== null
          ? wd.weekdaySharePct >= wd.weekendSharePct
            ? 'Weekday-Focused Cadence'
            : 'Weekend-Focused Cadence'
          : 'Unavailable',
      detail: deep.patterns.mostConsistentWeekday
        ? `Recorded contributions appeared on ${deep.patterns.mostConsistentWeekday.activeRatePct}% of ${deep.patterns.mostConsistentWeekday.label}s in the 2026 UTC calendar.`
        : 'Requires recorded 2026 UTC calendar days to summarize recurring day-of-week cadence.',
      evidence: deep.patterns.mostConsistentWeekday
        ? `${deep.patterns.mostConsistentWeekday.activeDays}/${deep.patterns.mostConsistentWeekday.recordedDays} ${deep.patterns.mostConsistentWeekday.label}s active · Weekdays ${wd.weekdaySharePct ?? 0}% / Weekends ${wd.weekendSharePct ?? 0}%`
        : 'Calendar distribution unavailable',
      source: 'GitHub GraphQL contributionCalendar',
      available: Boolean(deep.patterns.mostConsistentWeekday || wd.weekdaySharePct !== null),
    },
    {
      id: 'milestone',
      category: 'Milestone',
      title: 'Biggest Contribution Milestone',
      headline: biggestAchievement
        ? biggestAchievement.title
        : deep.contributionStats.mostActiveDay
          ? `${deep.contributionStats.mostActiveDay.count} in a Single Day`
          : 'Unavailable',
      detail: biggestAchievement
        ? biggestAchievement.evidence
        : deep.contributionStats.mostActiveDay
          ? `Highest daily count inside the 2026 UTC window occurred on ${deep.contributionStats.mostActiveDay.date}.`
          : 'No contribution milestone could be verified from returned metrics.',
      evidence: deep.contributionStats.mostActiveDay
        ? `Peak day: ${deep.contributionStats.mostActiveDay.date} (${deep.contributionStats.mostActiveDay.count})`
        : 'No peak day recorded',
      source: biggestAchievement ? biggestAchievement.source : 'GitHub GraphQL contributionCalendar',
      available: Boolean(biggestAchievement || deep.contributionStats.mostActiveDay),
    },
    {
      id: 'peak-period',
      category: 'Momentum',
      title: 'Most Active Development Period',
      headline: peakMonth ? `${peakMonth.label} 2026` : 'Unavailable',
      detail: peakMonth
        ? `${peakMonth.label} generated the highest recorded public contribution total (${NUMBER_FORMATTER.format(peakMonth.count)}).`
        : 'Contribution calendar days are required to pinpoint the strongest 2026 period.',
      evidence: peakWeek
        ? `${peakMonth?.label}: ${peakMonth?.count} · Peak week: ${peakWeek.label} (${peakWeek.total})`
        : peakMonth
          ? `${peakMonth.activeDays}/${peakMonth.recordedDays} active days`
          : 'Unavailable',
      source: 'GitHub GraphQL contributionCalendar',
      available: Boolean(peakMonth),
    },
    {
      id: 'repo-personality',
      category: 'Project Building',
      title: 'Repository-Building Personality',
      headline:
        repositoryTimeline.length > 0 && deep.repositoryIntelligence.olderContributedIn2026.length > 0
          ? 'Creator & Maintainer'
          : repositoryTimeline.length > 0
            ? 'New-Project Creator'
            : deep.repositoryIntelligence.olderContributedIn2026.length > 0
              ? 'Existing-Project Contributor'
              : 'No Public Repo Activity',
      detail:
        repositoryTimeline.length > 0 || deep.repositoryIntelligence.olderContributedIn2026.length > 0
          ? `Balances ${repositoryTimeline.length} newly created 2026 ${plural(repositoryTimeline.length, 'repo')} with ${deep.repositoryIntelligence.olderContributedIn2026.length} pre-2026 or external ${plural(deep.repositoryIntelligence.olderContributedIn2026.length, 'repo')}.`
          : 'No repositories created in 2026 or repository-linked PR/issue records were returned.',
      evidence: `${deep.repositoryIntelligence.activityDistribution.created2026Records} records on new repos · ${deep.repositoryIntelligence.activityDistribution.olderOrExternalRecords} on older/external`,
      source: 'GitHub REST Repositories & Search API',
      available:
        repositoryTimeline.length > 0 ||
        deep.repositoryIntelligence.olderContributedIn2026.length > 0,
    },
    {
      id: 'diversity',
      category: 'Technology Stack',
      title: 'Programming Diversity',
      headline:
        languages.languageDiversity > 0
          ? `${languages.languageDiversity} Detected ${plural(languages.languageDiversity, 'Language')}`
          : 'Unavailable',
      detail: languages.topLanguage
        ? `${languages.topLanguage} led detected source bytes/repos inside public 2026 repositories.`
        : 'No language data returned for public repositories created in 2026 UTC.',
      evidence:
        languages.distribution.length > 0
          ? languages.distribution
              .slice(0, 3)
              .map((l) =>
                languages.hasByteBreakdown && l.byteSharePct !== null
                  ? `${l.language} ${l.byteSharePct}%`
                  : `${l.language} (${l.repoCount})`,
              )
              .join(' · ')
          : 'No language bytes available',
      source: languages.hasByteBreakdown ? 'GitHub REST /languages API' : 'GitHub REST Repositories API',
      available: languages.languageDiversity > 0,
    },
    {
      id: 'collaboration',
      category: 'Collaboration',
      title: 'Collaboration Profile',
      headline:
        (reviewsVal ?? 0) >= 2
          ? 'Review-Engaged Collaborator'
          : (deep.collaboration.externalReposContributedCount ?? 0) >= 1
            ? 'External Contributor'
            : (prsOpenedVal ?? 0) > 0
              ? 'Pull-Request Workflow'
              : status === 'insufficient'
                ? 'Unavailable'
                : 'Independent Public Workflow',
      detail:
        prsOpenedVal !== null || reviewsVal !== null
          ? `Recorded ${prsOpenedVal ?? 'unavailable'} PRs opened, ${prsMergedVal ?? 'unavailable'} merged, and ${reviewsVal ?? 'unavailable'} code reviews submitted.`
          : 'Pull request and code review counters were unavailable for this session.',
      evidence: `External PRs authored: ${deep.collaboration.externalPullRequestsAuthored ?? 'Unavailable'} · Received: ${deep.collaboration.externalPullRequestsReceived ?? 'Unavailable'} · Public orgs: Unavailable`,
      source: 'GitHub REST Search & GraphQL Reviews',
      available: prsOpenedVal !== null || reviewsVal !== null,
    },
    {
      id: 'unique-achievement',
      category: 'Standout Record',
      title: 'Unique GitHub Achievement',
      headline: uniqueAchievement ? uniqueAchievement.title : 'Pending Data',
      detail: uniqueAchievement
        ? uniqueAchievement.evidence
        : 'No standout achievement threshold has been verified yet in the returned 2026 UTC dataset.',
      evidence: uniqueAchievement ? `Verified via ${uniqueAchievement.source}` : 'Zero unverified badges fabricated',
      source: uniqueAchievement ? uniqueAchievement.source : 'Verified 2026 API Dataset',
      available: Boolean(uniqueAchievement),
    },
  ];

  // Executive introduction for the Yearbook
  const introduction =
    status === 'insufficient'
      ? `This 2026 developer yearbook for @${login} contains only verified public metrics returned by the GitHub API. Because core counters were unavailable, no narrative claims or personality traits were invented.`
      : status === 'zero'
        ? `Across January 1 – December 31, 2026 (UTC), verified public GitHub counters for @${login} returned zero activity. Private contributions restricted by OAuth scope are intentionally excluded.`
        : `Generated strictly from verified 2026 UTC GitHub records for @${login}: ${totalContributionsVal !== null ? `${NUMBER_FORMATTER.format(totalContributionsVal)} public contributions` : 'calendar total unavailable'}, ${commitsVal !== null ? `${NUMBER_FORMATTER.format(commitsVal)} commit contributions` : 'commits unavailable'}, and ${reposCreatedVal !== null ? `${reposCreatedVal} new public ${plural(reposCreatedVal, 'repository', 'repositories')}` : 'repository count unavailable'}.`;

  // Final Rewind closing summary
  const finalReveal: FinalRewindSummary = {
    heading: 'THIS WAS YOUR 2026 IN CODE.',
    displayName,
    login,
    avatarUrl,
    profileUrl,
    totalContributions:
      totalContributionsVal !== null ? NUMBER_FORMATTER.format(totalContributionsVal) : 'Unavailable',
    totalCommits: commitsVal !== null ? NUMBER_FORMATTER.format(commitsVal) : 'Unavailable',
    topLanguage: languages.topLanguage ?? 'Unavailable',
    mostActiveRepository: mostActiveRepo ? mostActiveRepo.name : 'None verified',
    biggestMilestone: biggestAchievement ? biggestAchievement.title : 'None verified',
    developerIdentity: personality.title,
    traitTitles: traits.map((t) => t.title),
    closingLine:
      status === 'ready'
        ? `Every milestone, number, and chapter above reflects verified public activity inside January 1 – December 31, 2026 (UTC).`
        : 'Unavailable metrics are preserved transparently without estimation or fabricated activity.',
  };

  return {
    generationMode: 'local-deterministic',
    disclosure:
      'Narrative text generated by the deterministic local story engine strictly from verified 2026 UTC GitHub metrics. No external paid AI API is required, and no API keys or private tokens are ever used or exposed.',
    status,
    reportingWindow: 'January 1 – December 31, 2026 (UTC)',
    introduction,
    chapters,
    insights: insightCards,
    evolution: {
      status: personality.status,
      primaryTitle: personality.title,
      summary: evolutionSummary,
      traits,
    },
    repositoryTimeline,
    achievements,
    finalReveal,
    sourceSnapshotIso: report.collectedAtIso,
  };
}
