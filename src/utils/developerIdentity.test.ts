import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  ContributionCalendarDay,
  GitHubActivityReport,
  NormalizedRepository,
  TrackedMetric,
} from '../../server/githubTypes';
import { deriveRewindInsights } from './rewindInsights';
import {
  analyzeDeveloperPersonality,
  analyzeLanguageIdentity,
  deriveVerifiedAchievements,
  selectRepositoryHighlights,
} from './developerIdentity';

function metric(
  value: number | null,
  availability: TrackedMetric<number>['availability'] = 'available',
): TrackedMetric<number> {
  return { value, availability, source: 'test', note: null };
}

function day(date: string, count: number): ContributionCalendarDay {
  return {
    date,
    count,
    weekday: new Date(`${date}T00:00:00Z`).getUTCDay(),
    level: count > 0 ? 'SECOND_QUARTILE' : 'NONE',
    color: null,
  };
}

function repo(overrides: Partial<NormalizedRepository>): NormalizedRepository {
  const name = overrides.name ?? 'alpha';
  return {
    id: 'r1',
    name,
    fullName: overrides.fullName ?? `codeambarish-hash/${name}`,
    url: overrides.url ?? `https://github.com/codeambarish-hash/${name}`,
    createdAt: '2026-02-01T00:00:00Z',
    pushedAt: '2026-10-01T00:00:00Z',
    primaryLanguage: 'TypeScript',
    isPrivate: false,
    isFork: false,
    description: null,
    stargazersCount: null,
    forksCount: null,
    languages: null,
    ...overrides,
  };
}

function makeReport(overrides?: Partial<GitHubActivityReport>): GitHubActivityReport {
  return {
    targetUsername: 'codeambarish-hash',
    connectedUsername: 'codeambarish-hash',
    accountMatchesTarget: true,
    reportingPeriod: {
      year: 2026,
      startIso: '2026-01-01T00:00:00Z',
      endIso: '2026-12-31T23:59:59Z',
      timezone: 'UTC',
    },
    collectedAtIso: '2026-12-31T12:00:00Z',
    grantedScope: 'read:user',
    rateLimit: { limit: 5000, remaining: 4900, resetAtIso: null, rateLimited: false },
    pagination: [],
    validation: {
      allDatesWithin2026: true,
      invalidDateRecordsDropped: 0,
      outOfRangeRecordsDropped: 0,
      duplicatesRemoved: 0,
      missingFieldRecords: 0,
      paginationCompletedAll: true,
      unavailableMetricsCount: 0,
      partialMetricsCount: 0,
      checkedAtIso: '2026-12-31T12:00:00Z',
    },
    ownerContributions: {
      commits: metric(0),
      pullRequestsOpened: metric(0),
      pullRequestsMerged: metric(0),
      issuesOpened: metric(0),
      issuesClosed: metric(0),
      codeReviewsSubmitted: metric(0),
      repositoriesCreated: metric(0),
      contributionCalendarDays: metric(0),
      calendarTotalContributions: metric(0),
      totalRestrictedContributionsExcluded: true,
      calendarDays: [],
      pullRequests: [],
      issues: [],
      repositories: [],
    },
    repositoryReceivedActivity: {
      externalPullRequestsOpened: metric(0),
      externalIssuesOpened: metric(0),
      pullRequests: [],
      issues: [],
    },
    nonContributionEvents: {
      eventsCount: metric(0),
      eventsByType: {},
      records: [],
      note: 'Excluded',
    },
    warnings: [],
    errors: [],
    ...overrides,
  };
}

test('analyzeLanguageIdentity prefers byte breakdown when available and excludes non-2026 repos', () => {
  const result = analyzeLanguageIdentity([
    repo({ id: 'old', name: 'legacy', createdAt: '2025-05-01T00:00:00Z', primaryLanguage: 'Rust' }),
    repo({
      id: 'r1',
      name: 'quorum',
      languages: { TypeScript: 8000, CSS: 2000 },
      primaryLanguage: 'TypeScript',
    }),
    repo({
      id: 'r2',
      name: 'tools',
      languages: { Python: 6000 },
      primaryLanguage: 'Python',
    }),
  ]);

  assert.equal(result.hasByteBreakdown, true);
  assert.equal(result.totalReposAnalyzed, 2);
  assert.equal(result.languageDiversity, 3);
  assert.equal(result.topLanguage, 'TypeScript');
  assert.equal(result.distribution[0].byteSharePct, 50);
  assert.match(result.disclaimer, /do not necessarily represent actual coding time/i);
});

test('analyzeLanguageIdentity falls back to primaryLanguage when byte breakdown is unavailable', () => {
  const result = analyzeLanguageIdentity([
    repo({ id: 'r1', name: 'a', primaryLanguage: 'Python', languages: null }),
    repo({ id: 'r2', name: 'b', primaryLanguage: 'Python', languages: null }),
    repo({ id: 'r3', name: 'c', primaryLanguage: 'Go', languages: null }),
  ]);

  assert.equal(result.hasByteBreakdown, false);
  assert.equal(result.topLanguage, 'Python');
  assert.equal(result.distribution[0].byteSharePct, null);
  assert.equal(result.distribution[0].repoSharePct, 67);
});

test('selectRepositoryHighlights ranks by verified 2026 activity and preserves current snapshots cleanly', () => {
  const report = makeReport({
    ownerContributions: {
      ...makeReport().ownerContributions,
      repositories: [
        repo({ id: 'r1', name: 'quiet', fullName: 'codeambarish-hash/quiet', createdAt: '2026-08-01T00:00:00Z', stargazersCount: 50 }),
        repo({ id: 'r2', name: 'active', fullName: 'codeambarish-hash/active', createdAt: '2026-02-01T00:00:00Z', stargazersCount: 3 }),
      ],
      pullRequests: [
        {
          id: 'p1',
          number: 1,
          repoFullName: 'codeambarish-hash/active',
          authorLogin: 'codeambarish-hash',
          title: 'PR 1',
          url: 'https://github.com/codeambarish-hash/active/pull/1',
          createdAt: '2026-03-01T00:00:00Z',
          mergedAt: '2026-03-02T00:00:00Z',
          closedAt: '2026-03-02T00:00:00Z',
          isOwnerAuthored: true,
          isExternalToOwnerRepo: false,
        },
      ],
    },
  });

  const highlights = selectRepositoryHighlights(report);
  assert.equal(highlights[0].name, 'active');
  assert.equal(highlights[0].prsIn2026, 1);
  assert.equal(highlights[0].starsCurrentSnapshot, 3);
  assert.equal(highlights[1].name, 'quiet');
  assert.equal(highlights[1].starsCurrentSnapshot, 50);
});

test('analyzeDeveloperPersonality refuses to assign a title when data is unavailable or zero', () => {
  const unavailReport = makeReport({
    ownerContributions: {
      ...makeReport().ownerContributions,
      commits: metric(null, 'unavailable'),
      pullRequestsOpened: metric(null, 'unavailable'),
      pullRequestsMerged: metric(null, 'unavailable'),
      issuesOpened: metric(null, 'unavailable'),
      issuesClosed: metric(null, 'unavailable'),
      codeReviewsSubmitted: metric(null, 'unavailable'),
      repositoriesCreated: metric(null, 'unavailable'),
      contributionCalendarDays: metric(null, 'unavailable'),
      calendarTotalContributions: metric(null, 'unavailable'),
    },
  });
  const unavailInsights = deriveRewindInsights(unavailReport);
  const unavailLang = analyzeLanguageIdentity([]);
  assert.equal(
    analyzeDeveloperPersonality(unavailReport, unavailInsights, unavailLang).status,
    'insufficient',
  );

  const zeroReport = makeReport();
  const zeroInsights = deriveRewindInsights(zeroReport);
  assert.equal(
    analyzeDeveloperPersonality(zeroReport, zeroInsights, unavailLang).status,
    'zero',
  );
});

test('deriveVerifiedAchievements emits only earned verifiable milestones', () => {
  const report = makeReport({
    ownerContributions: {
      ...makeReport().ownerContributions,
      commits: metric(120),
      pullRequestsOpened: metric(6),
      pullRequestsMerged: metric(5),
      codeReviewsSubmitted: metric(2),
      repositoriesCreated: metric(3),
      calendarTotalContributions: metric(140),
      calendarDays: [
        day('2026-03-01', 10),
        day('2026-03-02', 10),
        day('2026-03-03', 10),
        day('2026-03-04', 10),
        day('2026-03-05', 10),
        day('2026-03-06', 10),
        day('2026-03-07', 10),
      ],
      repositories: [
        repo({ id: 'r1', name: 'first-app', createdAt: '2026-01-12T00:00:00Z', primaryLanguage: 'TypeScript' }),
        repo({ id: 'r2', name: 'py-tool', createdAt: '2026-04-01T00:00:00Z', primaryLanguage: 'Python' }),
        repo({ id: 'r3', name: 'go-api', createdAt: '2026-06-01T00:00:00Z', primaryLanguage: 'Go' }),
      ],
      pullRequests: [
        {
          id: 'p1',
          number: 4,
          repoFullName: 'codeambarish-hash/first-app',
          authorLogin: 'codeambarish-hash',
          title: 'Ship v1',
          url: 'https://github.com/codeambarish-hash/first-app/pull/4',
          createdAt: '2026-02-10T00:00:00Z',
          mergedAt: '2026-02-11T00:00:00Z',
          closedAt: '2026-02-11T00:00:00Z',
          isOwnerAuthored: true,
          isExternalToOwnerRepo: false,
        },
      ],
    },
  });

  const insights = deriveRewindInsights(report);
  const lang = analyzeLanguageIdentity(report.ownerContributions.repositories);
  const highlights = selectRepositoryHighlights(report);
  const achievements = deriveVerifiedAchievements(report, insights, lang, highlights);

  const ids = new Set(achievements.map((a) => a.id));
  assert.ok(ids.has('first-repo-2026'));
  assert.ok(ids.has('most-active-repo-2026'));
  assert.ok(ids.has('contrib-milestone-100'));
  assert.ok(ids.has('streak-milestone-7'));
  assert.ok(ids.has('pr-merged-5'));
  assert.ok(ids.has('code-reviewer-2026'));
  assert.ok(ids.has('repos-created-3'));
  assert.ok(ids.has('polyglot-2026'));
  assert.equal(achievements.find((a) => a.id === 'first-repo-2026')?.evidence.includes('first-app'), true);
});
