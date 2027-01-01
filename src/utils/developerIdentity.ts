import type {
  GitHubActivityReport,
  NormalizedRepository,
} from '../../server/githubTypes';
import {
  isMetricAvailable,
  type RewindInsights,
} from './rewindInsights';

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

export interface LanguageEntry {
  language: string;
  bytes: number;
  repoCount: number;
  byteSharePct: number | null;
  repoSharePct: number;
  repos: string[];
}

export interface RepositoryLanguageRow {
  id: string;
  name: string;
  url: string;
  primaryLanguage: string | null;
  breakdown: Array<{ language: string; bytes: number; pct: number }>;
  totalBytes: number;
}

export interface LanguageIdentity {
  topLanguage: string | null;
  languageDiversity: number;
  hasByteBreakdown: boolean;
  totalBytes: number;
  totalReposAnalyzed: number;
  distribution: LanguageEntry[];
  repositoryBreakdown: RepositoryLanguageRow[];
  disclaimer: string;
}

export interface RepositoryHighlight {
  id: string;
  name: string;
  fullName: string;
  url: string;
  description: string | null;
  primaryLanguage: string | null;
  createdAt: string;
  pushedAt: string | null;
  isFork: boolean;
  /** Current snapshot from GitHub REST API (NOT historical 2026 star count). */
  starsCurrentSnapshot: number | null;
  /** Current snapshot from GitHub REST API (NOT historical 2026 fork count). */
  forksCurrentSnapshot: number | null;
  prsIn2026: number;
  issuesIn2026: number;
  totalActivityRecords2026: number;
  highlightReason: string;
}

export interface VerifiedAchievement {
  id: string;
  category: 'Milestone' | 'Repository' | 'Consistency' | 'Collaboration' | 'Language';
  title: string;
  evidence: string;
  source: string;
}

export interface PersonalityAnalysis {
  status: 'derived' | 'zero' | 'insufficient';
  title: string;
  tagline: string;
  workingPattern: string;
  consistencyNote: string;
  collaborationPattern: string;
  mostActivePeriod: string | null;
  preferredLanguages: string[];
  evidence: string[];
}

const LANGUAGE_DISCLAIMER =
  'Repository language statistics reflect detected source code inside public repositories created in 2026 and do not necessarily represent actual coding time or commit frequency.';

/**
 * Analyzes repository languages strictly from 2026-created repositories.
 * Clearly distinguishes byte-weighted /languages breakdown from primaryLanguage counts.
 */
export function analyzeLanguageIdentity(repositories: NormalizedRepository[]): LanguageIdentity {
  const repos2026 = repositories.filter(
    (r) => typeof r.createdAt === 'string' && r.createdAt.startsWith('2026-'),
  );

  const entryMap = new Map<
    string,
    { language: string; bytes: number; repos: Set<string>; primaryCount: number }
  >();

  let totalBytes = 0;
  let hasByteBreakdown = false;
  const repositoryBreakdown: RepositoryLanguageRow[] = [];

  for (const repo of repos2026) {
    const langMap = repo.languages && typeof repo.languages === 'object' ? repo.languages : null;
    const validEntries = langMap
      ? Object.entries(langMap).filter(
          ([lang, bytes]) => lang.trim().length > 0 && typeof bytes === 'number' && bytes > 0,
        )
      : [];

    if (validEntries.length > 0) {
      hasByteBreakdown = true;
      const repoTotal = validEntries.reduce((sum, [, b]) => sum + b, 0);
      totalBytes += repoTotal;

      for (const [lang, bytes] of validEntries) {
        const current = entryMap.get(lang) ?? {
          language: lang,
          bytes: 0,
          repos: new Set<string>(),
          primaryCount: 0,
        };
        current.bytes += bytes;
        current.repos.add(repo.name);
        if (repo.primaryLanguage === lang) {
          current.primaryCount += 1;
        }
        entryMap.set(lang, current);
      }

      repositoryBreakdown.push({
        id: repo.id,
        name: repo.name,
        url: repo.url,
        primaryLanguage: repo.primaryLanguage,
        totalBytes: repoTotal,
        breakdown: validEntries
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([language, bytes]) => ({
            language,
            bytes,
            pct: Math.round((bytes / repoTotal) * 100),
          })),
      });
    } else if (repo.primaryLanguage) {
      const lang = repo.primaryLanguage;
      const current = entryMap.get(lang) ?? {
        language: lang,
        bytes: 0,
        repos: new Set<string>(),
        primaryCount: 0,
      };
      current.repos.add(repo.name);
      current.primaryCount += 1;
      entryMap.set(lang, current);

      repositoryBreakdown.push({
        id: repo.id,
        name: repo.name,
        url: repo.url,
        primaryLanguage: lang,
        totalBytes: 0,
        breakdown: [{ language: lang, bytes: 0, pct: 100 }],
      });
    }
  }

  const totalReposWithLanguage = repositoryBreakdown.length;
  const distribution: LanguageEntry[] = Array.from(entryMap.values())
    .map((entry) => ({
      language: entry.language,
      bytes: entry.bytes,
      repoCount: entry.repos.size,
      byteSharePct:
        hasByteBreakdown && totalBytes > 0
          ? Math.round((entry.bytes / totalBytes) * 1000) / 10
          : null,
      repoSharePct:
        totalReposWithLanguage > 0
          ? Math.round((entry.repos.size / totalReposWithLanguage) * 100)
          : 0,
      repos: Array.from(entry.repos).sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => {
      if (hasByteBreakdown && a.bytes !== b.bytes) return b.bytes - a.bytes;
      if (a.repoCount !== b.repoCount) return b.repoCount - a.repoCount;
      return a.language.localeCompare(b.language);
    });

  return {
    topLanguage: distribution.length > 0 ? distribution[0].language : null,
    languageDiversity: distribution.length,
    hasByteBreakdown,
    totalBytes,
    totalReposAnalyzed: totalReposWithLanguage,
    distribution,
    repositoryBreakdown: repositoryBreakdown.sort((a, b) => b.totalBytes - a.totalBytes || a.name.localeCompare(b.name)),
    disclaimer: LANGUAGE_DISCLAIMER,
  };
}

/**
 * Surfaces meaningful 2026 repositories based strictly on verified 2026 activity & creation metadata.
 * Never invents popularity rankings; current star/fork counts are explicitly labeled as snapshots.
 */
export function selectRepositoryHighlights(
  report: GitHubActivityReport,
): RepositoryHighlight[] {
  const prsByRepo = new Map<string, number>();
  for (const pr of report.ownerContributions.pullRequests) {
    const key = pr.repoFullName.toLowerCase();
    prsByRepo.set(key, (prsByRepo.get(key) ?? 0) + 1);
  }

  const issuesByRepo = new Map<string, number>();
  for (const issue of report.ownerContributions.issues) {
    const key = issue.repoFullName.toLowerCase();
    issuesByRepo.set(key, (issuesByRepo.get(key) ?? 0) + 1);
  }

  const repos2026 = report.ownerContributions.repositories.filter(
    (r) => typeof r.createdAt === 'string' && r.createdAt.startsWith('2026-'),
  );

  const mapped: RepositoryHighlight[] = repos2026.map((repo) => {
    const key = repo.fullName.toLowerCase();
    const prsIn2026 = prsByRepo.get(key) ?? 0;
    const issuesIn2026 = issuesByRepo.get(key) ?? 0;
    const totalActivityRecords2026 = prsIn2026 + issuesIn2026;

    let highlightReason = `Created ${repo.createdAt.slice(0, 10)}`;
    if (totalActivityRecords2026 > 0) {
      const parts: string[] = [];
      if (prsIn2026 > 0) parts.push(`${prsIn2026} ${prsIn2026 === 1 ? 'PR' : 'PRs'}`);
      if (issuesIn2026 > 0) parts.push(`${issuesIn2026} ${issuesIn2026 === 1 ? 'issue' : 'issues'}`);
      highlightReason = `Verified 2026 activity: ${parts.join(' · ')}`;
    } else if (repo.pushedAt && repo.pushedAt.startsWith('2026-')) {
      highlightReason = `Last pushed ${repo.pushedAt.slice(0, 10)}`;
    }

    return {
      id: repo.id,
      name: repo.name,
      fullName: repo.fullName,
      url: repo.url,
      description: repo.description ?? null,
      primaryLanguage: repo.primaryLanguage,
      createdAt: repo.createdAt,
      pushedAt: repo.pushedAt,
      isFork: repo.isFork,
      starsCurrentSnapshot:
        typeof repo.stargazersCount === 'number' ? repo.stargazersCount : null,
      forksCurrentSnapshot: typeof repo.forksCount === 'number' ? repo.forksCount : null,
      prsIn2026,
      issuesIn2026,
      totalActivityRecords2026,
      highlightReason,
    };
  });

  // Sort strictly by verified 2026 recorded activity, then original-before-fork, then newest creation date
  return mapped
    .sort((a, b) => {
      if (b.totalActivityRecords2026 !== a.totalActivityRecords2026) {
        return b.totalActivityRecords2026 - a.totalActivityRecords2026;
      }
      if (a.isFork !== b.isFork) return a.isFork ? 1 : -1;
      return b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, 6);
}

/**
 * Generates an evidence-backed Developer Personality analysis exclusively from 2026 data.
 * Never assigns a personality title when evidence is unavailable or zero.
 */
export function analyzeDeveloperPersonality(
  report: GitHubActivityReport,
  insights: RewindInsights,
  languageIdentity: LanguageIdentity,
): PersonalityAnalysis {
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
  const extPrs = isMetricAvailable(report.repositoryReceivedActivity.externalPullRequestsOpened)
    ? report.repositoryReceivedActivity.externalPullRequestsOpened.value!
    : 0;

  const available = [
    commits,
    calendarTotal,
    prsOpened,
    prsMerged,
    reviews,
    issuesOpened,
    issuesClosed,
    reposCreated,
  ].filter((v): v is number => v !== null);

  const preferredLanguages = languageIdentity.distribution
    .slice(0, 3)
    .map((entry) => entry.language);

  if (available.length === 0) {
    return {
      status: 'insufficient',
      title: 'Insufficient Verified Data',
      tagline: 'Not enough verified 2026 GitHub metrics were returned to assign a personality title.',
      workingPattern: 'Unavailable — rerun collection when API access permits.',
      consistencyNote: 'Contribution calendar data unavailable.',
      collaborationPattern: 'Pull request and review data unavailable.',
      mostActivePeriod: null,
      preferredLanguages,
      evidence: [],
    };
  }

  if (available.reduce((sum, v) => sum + v, 0) === 0) {
    return {
      status: 'zero',
      title: 'No Public Activity Recorded',
      tagline: 'All available public 2026 counters returned zero, so no personality title is assigned.',
      workingPattern: 'No public commits, pull requests, issues, or new repositories recorded in 2026 UTC.',
      consistencyNote: 'Zero active public days recorded in the 2026 UTC calendar.',
      collaborationPattern: 'No public pull requests or code reviews recorded in 2026 UTC.',
      mostActivePeriod: null,
      preferredLanguages: [],
      evidence: ['Verified public 2026 counters all equal 0'],
    };
  }

  const evidence: string[] = [];
  if (commits !== null && commits > 0) {
    evidence.push(`${NUMBER_FORMATTER.format(commits)} public commit contributions`);
  }
  if (insights.activeDaysCount > 0) {
    evidence.push(
      `${NUMBER_FORMATTER.format(insights.activeDaysCount)} active days · ${insights.longestStreak2026}-day streak`,
    );
  }
  if (prsOpened !== null && prsOpened > 0) {
    evidence.push(
      `${NUMBER_FORMATTER.format(prsOpened)} PRs opened${
        prsMerged !== null ? ` (${NUMBER_FORMATTER.format(prsMerged)} merged)` : ''
      }`,
    );
  }
  if (reviews !== null && reviews > 0) {
    evidence.push(`${NUMBER_FORMATTER.format(reviews)} code reviews submitted`);
  }
  if (issuesOpened !== null || issuesClosed !== null) {
    const parts: string[] = [];
    if (issuesOpened !== null && issuesOpened > 0) parts.push(`${issuesOpened} opened`);
    if (issuesClosed !== null && issuesClosed > 0) parts.push(`${issuesClosed} closed`);
    if (parts.length > 0) evidence.push(`Issues: ${parts.join(', ')}`);
  }
  if (reposCreated !== null && reposCreated > 0) {
    evidence.push(
      `${NUMBER_FORMATTER.format(reposCreated)} public ${reposCreated === 1 ? 'repo' : 'repos'} created in 2026`,
    );
  }

  const busiestShare =
    insights.busiestMonth && insights.calendarTotal > 0
      ? insights.busiestMonth.count / insights.calendarTotal
      : 0;

  const mostActivePeriod =
    insights.busiestMonth && insights.mostActiveWeekday
      ? `${insights.busiestMonth.label} 2026 · strongest day ${insights.mostActiveWeekday.label} (UTC)`
      : insights.busiestMonth
        ? `${insights.busiestMonth.label} 2026 (${insights.busiestMonth.count} contributions)`
        : null;

  const consistencyNote =
    insights.calendarDaysCount === 0
      ? 'Contribution calendar unavailable for consistency analysis.'
      : insights.longestStreak2026 >= 21 || insights.activeDaysCount >= 180
        ? `Sustained cadence: ${insights.activeDaysCount} active days and a ${insights.longestStreak2026}-day longest streak.`
        : busiestShare >= 0.45 && insights.busiestMonth
          ? `Burst-oriented cadence: ${Math.round(busiestShare * 100)}% of recorded calendar contributions landed in ${insights.busiestMonth.label}.`
          : `${insights.activeDaysCount} active days recorded across ${insights.calendarDaysCount} UTC days (${insights.longestStreak2026}-day longest streak).`;

  const collaborationPattern =
    (reviews ?? 0) >= 3
      ? `Review-active collaborator with ${reviews} submitted code reviews and ${prsOpened ?? 0} PRs opened.`
      : (prsOpened ?? 0) > 0
        ? `${prsOpened} PRs opened${prsMerged !== null ? `, ${prsMerged} merged` : ''}${
            extPrs > 0 ? ` · ${extPrs} external PRs received on public repos` : ''
          }.`
        : reviews === null
          ? 'Code review count unavailable for this session.'
          : 'Primarily solo commit-and-repository workflow across public 2026 records.';

  let title = 'The Consistent Builder';
  let tagline = 'Purposeful, verifiable output defined your 2026 engineering year.';
  let workingPattern = 'Balanced public development across verified 2026 GitHub channels.';

  if (insights.activeDaysCount >= 180 || insights.longestStreak2026 >= 21) {
    title = 'The Consistent Builder';
    tagline = 'Steady day-to-day discipline powered your 2026 momentum.';
    workingPattern = 'High-frequency, repeatable shipping across consecutive weeks.';
  } else if ((reviews ?? 0) >= 3 || ((prsOpened ?? 0) >= 5 && extPrs > 0)) {
    title = 'The Open Source Enthusiast';
    tagline = 'Pull requests and collaborative review anchored your year in public code.';
    workingPattern = 'Collaborative pull-request and code-review driven iteration.';
  } else if ((reposCreated ?? 0) >= 5 && languageIdentity.languageDiversity >= 2) {
    title = 'The Project Explorer';
    tagline = 'Fresh repositories and multiple languages defined your creative curiosity.';
    workingPattern = 'Rapid experimentation and new project launches across tools.';
  } else if (
    (issuesOpened ?? 0) + (issuesClosed ?? 0) >= 6 &&
    insights.issueCloseRatePct !== null &&
    insights.issueCloseRatePct >= 60
  ) {
    title = 'The Problem Solver';
    tagline = 'Tracking, diagnosing, and resolving issues anchored your workflow.';
    workingPattern = 'Structured issue triage paired with consistent closure.';
  } else if ((prsMerged ?? 0) >= 5 && insights.prMergeRatePct !== null && insights.prMergeRatePct >= 70) {
    title = 'The Focused Shipper';
    tagline = 'Changes you opened moved reliably through merge.';
    workingPattern = 'Goal-oriented branch-to-merge execution.';
  } else if (busiestShare >= 0.45 && insights.busiestMonth) {
    title = 'The Sprint Builder';
    tagline = 'Concentrated, high-focus bursts drove your strongest 2026 output.';
    workingPattern = `Project sprints concentrated heavily around ${insights.busiestMonth.label} 2026.`;
  } else if ((commits ?? 0) > 0 && (prsOpened ?? 0) > 0 && (issuesOpened ?? 0) > 0) {
    title = 'The Systems Builder';
    tagline = 'Direct commits, pull requests, and issues progressed in sync.';
    workingPattern = 'Full-cycle engineering across code, PRs, and issue tracking.';
  } else {
    title = 'The Deliberate Builder';
    tagline = 'Measured, focused progress shaped your verified 2026 record.';
    workingPattern = 'Targeted public updates at an intentional pace.';
  }

  return {
    status: 'derived',
    title,
    tagline,
    workingPattern,
    consistencyNote,
    collaborationPattern,
    mostActivePeriod,
    preferredLanguages,
    evidence: evidence.slice(0, 5),
  };
}

/**
 * Generates strictly verified, evidence-based 2026 achievements.
 * Never invents badges when the underlying metric is unavailable or unmet.
 */
export function deriveVerifiedAchievements(
  report: GitHubActivityReport,
  insights: RewindInsights,
  languageIdentity: LanguageIdentity,
  highlights: RepositoryHighlight[],
): VerifiedAchievement[] {
  const achievements: VerifiedAchievement[] = [];
  const oc = report.ownerContributions;

  // 1. First repository created in 2026
  const reposSortedAsc = [...insights.recentRepos2026].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  if (reposSortedAsc.length > 0) {
    const first = reposSortedAsc[0];
    achievements.push({
      id: 'first-repo-2026',
      category: 'Repository',
      title: 'First Repository of 2026',
      evidence: `${first.name} created on ${first.createdAt.slice(0, 10)} UTC`,
      source: 'GitHub REST Repositories API',
    });
  }

  // 2. Most active repository (strictly by verified 2026 PR + issue records)
  const topActiveRepo = highlights.find((r) => r.totalActivityRecords2026 > 0);
  if (topActiveRepo) {
    achievements.push({
      id: 'most-active-repo-2026',
      category: 'Repository',
      title: 'Most Active 2026 Repository',
      evidence: `${topActiveRepo.name} (${topActiveRepo.totalActivityRecords2026} verified PR/issue records)`,
      source: 'GitHub REST Search API',
    });
  }

  // 3. Contribution milestone (highest achieved threshold)
  const calTotal = isMetricAvailable(oc.calendarTotalContributions)
    ? oc.calendarTotalContributions.value!
    : insights.calendarDaysCount > 0
      ? insights.calendarTotal
      : null;
  const contribMilestones = [1000, 500, 250, 100, 50, 10];
  if (calTotal !== null) {
    const hit = contribMilestones.find((m) => calTotal >= m);
    if (hit !== undefined) {
      achievements.push({
        id: `contrib-milestone-${hit}`,
        category: 'Milestone',
        title: `${NUMBER_FORMATTER.format(hit)}+ Contributions`,
        evidence: `${NUMBER_FORMATTER.format(calTotal)} verified calendar contributions in 2026 UTC`,
        source: 'GitHub GraphQL contributionCalendar',
      });
    }
  }

  // 4. Streak milestone
  const streakMilestones = [60, 30, 21, 14, 7];
  const streakHit = streakMilestones.find((m) => insights.longestStreak2026 >= m);
  if (streakHit !== undefined) {
    achievements.push({
      id: `streak-milestone-${streakHit}`,
      category: 'Consistency',
      title: `${streakHit}-Day Active Streak`,
      evidence: `Longest verified 2026 UTC streak reached ${insights.longestStreak2026} consecutive days`,
      source: 'GitHub GraphQL contributionCalendar',
    });
  }

  // 5. Pull request milestones
  const prsMerged = isMetricAvailable(oc.pullRequestsMerged) ? oc.pullRequestsMerged.value! : null;
  if (prsMerged !== null && prsMerged >= 1) {
    const prMilestones = [25, 10, 5, 1];
    const hit = prMilestones.find((m) => prsMerged >= m)!;
    achievements.push({
      id: `pr-merged-${hit}`,
      category: 'Collaboration',
      title: hit === 1 ? 'First Merged Pull Request' : `${hit}+ Pull Requests Merged`,
      evidence: `${NUMBER_FORMATTER.format(prsMerged)} verified public pull requests merged in 2026`,
      source: 'GitHub REST Search API',
    });
  }

  // 6. Code review collaboration milestone
  const reviews = isMetricAvailable(oc.codeReviewsSubmitted) ? oc.codeReviewsSubmitted.value! : null;
  if (reviews !== null && reviews >= 1) {
    achievements.push({
      id: 'code-reviewer-2026',
      category: 'Collaboration',
      title: 'Code Review Contributor',
      evidence: `${NUMBER_FORMATTER.format(reviews)} verified public code ${reviews === 1 ? 'review' : 'reviews'} submitted in 2026`,
      source: 'GitHub GraphQL contributionsCollection',
    });
  }

  // 7. Repository creation milestone
  const reposCreated = isMetricAvailable(oc.repositoriesCreated)
    ? oc.repositoriesCreated.value!
    : reposSortedAsc.length > 0
      ? reposSortedAsc.length
      : null;
  if (reposCreated !== null && reposCreated >= 3) {
    const repoMilestones = [10, 5, 3];
    const hit = repoMilestones.find((m) => reposCreated >= m)!;
    achievements.push({
      id: `repos-created-${hit}`,
      category: 'Repository',
      title: `${hit}+ Repositories Created`,
      evidence: `${NUMBER_FORMATTER.format(reposCreated)} public repositories created inside 2026 UTC`,
      source: 'GitHub REST Repositories API',
    });
  }

  // 8. Language diversity milestone
  if (languageIdentity.languageDiversity >= 3) {
    achievements.push({
      id: 'polyglot-2026',
      category: 'Language',
      title: 'Multi-Language Builder',
      evidence: `${languageIdentity.languageDiversity} distinct languages detected across 2026 repositories`,
      source: languageIdentity.hasByteBreakdown
        ? 'GitHub REST /languages API'
        : 'GitHub REST Repositories API',
    });
  }

  return achievements;
}
