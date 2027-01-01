import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  ContributionCalendarDay,
  GitHubActivityReport,
  TrackedMetric,
} from '../../server/githubTypes';
import { buildDeepAnalytics, clampDateRange2026 } from './deepAnalytics';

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

function makeBaseReport(overrides?: Partial<GitHubActivityReport>): GitHubActivityReport {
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
    collectedAtIso: '2026-12-31T18:00:00Z',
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
      checkedAtIso: '2026-12-31T18:00:00Z',
    },
    ownerContributions: {
      commits: metric(90),
      pullRequestsOpened: metric(4),
      pullRequestsMerged: metric(3),
      issuesOpened: metric(2),
      issuesClosed: metric(2),
      codeReviewsSubmitted: metric(1),
      repositoriesCreated: metric(1),
      contributionCalendarDays: metric(16),
      calendarTotalContributions: metric(50),
      totalRestrictedContributionsExcluded: true,
      pullRequests: [
        {
          id: 'p1',
          number: 1,
          repoFullName: 'codeambarish-hash/new-2026-app',
          authorLogin: 'codeambarish-hash',
          title: 'Launch feature',
          url: 'https://github.com/codeambarish-hash/new-2026-app/pull/1',
          createdAt: '2026-02-01T00:00:00Z',
          mergedAt: '2026-02-02T00:00:00Z',
          closedAt: '2026-02-02T00:00:00Z',
          isOwnerAuthored: true,
          isExternalToOwnerRepo: false,
        },
        {
          id: 'p2',
          number: 7,
          repoFullName: 'oss-org/older-lib',
          authorLogin: 'codeambarish-hash',
          title: 'Fix typo',
          url: 'https://github.com/oss-org/older-lib/pull/7',
          createdAt: '2026-03-04T00:00:00Z',
          mergedAt: '2026-03-05T00:00:00Z',
          closedAt: '2026-03-05T00:00:00Z',
          isOwnerAuthored: true,
          isExternalToOwnerRepo: true,
        },
      ],
      issues: [
        {
          id: 'i1',
          number: 2,
          repoFullName: 'codeambarish-hash/legacy-2024',
          authorLogin: 'codeambarish-hash',
          title: 'Bug report',
          url: 'https://github.com/codeambarish-hash/legacy-2024/issues/2',
          createdAt: '2026-04-01T00:00:00Z',
          closedAt: null,
          isOwnerAuthored: true,
          isExternalToOwnerRepo: false,
        },
      ],
      repositories: [
        {
          id: 'r1',
          name: 'new-2026-app',
          fullName: 'codeambarish-hash/new-2026-app',
          url: 'https://github.com/codeambarish-hash/new-2026-app',
          createdAt: '2026-01-20T00:00:00Z',
          pushedAt: '2026-12-01T00:00:00Z',
          primaryLanguage: 'TypeScript',
          isPrivate: false,
          isFork: false,
          languages: { TypeScript: 40000 },
        },
      ],
      calendarDays: [
        // 3-day active streak: Feb 1 (Sun), Feb 2 (Mon), Feb 3 (Tue)
        day('2026-02-01', 2),
        day('2026-02-02', 5),
        day('2026-02-03', 3),
        // 4-day recorded inactive run: Feb 4..7
        day('2026-02-04', 0),
        day('2026-02-05', 0),
        day('2026-02-06', 0),
        day('2026-02-07', 0),
        // Gap on Feb 8 (unrecorded) breaks runs cleanly!
        day('2026-02-09', 4),
        day('2026-02-10', 4),
        day('2026-02-11', 1),
        day('2026-02-12', 1),
        day('2026-02-13', 2),
        day('2026-02-14', 2),
        day('2026-02-15', 3),
        // Out-of-year records must be ignored
        day('2025-12-31', 99),
        day('2027-01-01', 99),
      ],
    },
    repositoryReceivedActivity: {
      externalPullRequestsOpened: metric(1),
      externalIssuesOpened: metric(0),
      pullRequests: [],
      issues: [],
    },
    nonContributionEvents: {
      eventsCount: metric(0),
      eventsByType: {},
      records: [],
      note: 'test',
    },
    warnings: [],
    errors: [],
    ...overrides,
  };
}

test('clampDateRange2026 strictly enforces 2026 boundaries and swaps reversed bounds', () => {
  assert.deepEqual(clampDateRange2026({ startDate: '2025-11-01', endDate: '2027-03-01' }), {
    startDate: '2026-01-01',
    endDate: '2026-12-31',
  });
  assert.deepEqual(clampDateRange2026({ startDate: '2026-08-10', endDate: '2026-03-05' }), {
    startDate: '2026-03-05',
    endDate: '2026-08-10',
  });
});

test('buildDeepAnalytics ignores 2025/2027 days and calculates streaks, inactive run, weekday vs weekend, and consistency accurately', () => {
  const result = buildDeepAnalytics(makeBaseReport());

  assert.equal(result.contributionStats.recordedDays, 14);
  assert.equal(result.contributionStats.activeDays, 10);
  assert.equal(result.contributionStats.longestStreak?.days, 7); // Feb 9..15
  assert.equal(result.contributionStats.longestStreak?.startDate, '2026-02-09');
  assert.equal(result.contributionStats.trailingYearStreak?.days, 7);
  assert.equal(result.patterns.longestInactivePeriod?.days, 4); // Feb 4..7
  assert.equal(result.patterns.consistencyScorePct, Math.round((10 / 14) * 100));
  assert.equal(result.contributionStats.mostActiveDay?.date, '2026-02-02');
  assert.equal(result.contributionStats.mostActiveDay?.count, 5);
  assert.equal(result.patterns.weekdayVsWeekend.weekendDays, 4); // Feb 1, 7, 14, 15
  assert.equal(result.patterns.weekdayVsWeekend.weekdayDays, 10);
});

test('buildDeepAnalytics distinguishes repos created in 2026 from older/external repos contributed to in 2026', () => {
  const result = buildDeepAnalytics(makeBaseReport());

  assert.equal(result.repositoryIntelligence.createdIn2026.length, 1);
  assert.equal(result.repositoryIntelligence.createdIn2026[0].name, 'new-2026-app');
  assert.equal(result.repositoryIntelligence.olderContributedIn2026.length, 2);
  const olderNames = result.repositoryIntelligence.olderContributedIn2026
    .map((r) => r.fullName)
    .sort();
  assert.deepEqual(olderNames, ['codeambarish-hash/legacy-2024', 'oss-org/older-lib']);
  assert.equal(result.collaboration.externalPullRequestsAuthored, 1);
  assert.equal(result.collaboration.externalReposContributedCount, 1);
  assert.equal(result.collaboration.publicOrgContributions.availability, 'unavailable');
});

test('buildDeepAnalytics supports sub-range date filtering and refuses false consistency score with < 14 recorded days', () => {
  const filtered = buildDeepAnalytics(makeBaseReport(), {
    startDate: '2026-02-01',
    endDate: '2026-02-07',
  });

  assert.equal(filtered.isFiltered, true);
  assert.equal(filtered.contributionStats.recordedDays, 7);
  assert.equal(filtered.contributionStats.totalContributions, 10);
  assert.equal(filtered.contributionStats.activeDays, 3);
  assert.equal(filtered.patterns.consistencyScorePct, null);
  assert.equal(filtered.contributionStats.trailingYearStreak?.days, 0);
});

test('buildDeepAnalytics reports honest unavailable states when all metrics and calendar are missing', () => {
  const base = makeBaseReport();
  const empty = makeBaseReport({
    ownerContributions: {
      ...base.ownerContributions,
      commits: metric(null, 'unavailable'),
      pullRequestsOpened: metric(null, 'unavailable'),
      pullRequestsMerged: metric(null, 'unavailable'),
      issuesOpened: metric(null, 'unavailable'),
      issuesClosed: metric(null, 'unavailable'),
      codeReviewsSubmitted: metric(null, 'unavailable'),
      repositoriesCreated: metric(null, 'unavailable'),
      calendarTotalContributions: metric(null, 'unavailable'),
      pullRequests: [],
      issues: [],
      repositories: [],
      calendarDays: [],
    },
  });

  const result = buildDeepAnalytics(empty);
  assert.equal(result.contributionStats.hasCalendarData, false);
  assert.equal(result.contributionStats.totalContributions, null);
  assert.equal(result.contributionStats.longestStreak, null);
  assert.equal(result.patterns.consistencyScorePct, null);
  assert.equal(result.collaboration.pullRequestsOpened, null);
  assert.equal(result.completeness.unavailableCount >= 8, true);
});
