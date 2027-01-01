import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  ContributionCalendarDay,
  GitHubActivityReport,
  TrackedMetric,
} from '../../server/githubTypes';
import {
  computeVerifiedRatioPct,
  deriveCodingPersonality,
  deriveRewindInsights,
  formatTrackedMetricValue,
  isMetricAvailable,
} from './rewindInsights';

function metric(
  value: number | null,
  availability: TrackedMetric<number>['availability'] = 'available',
): TrackedMetric<number> {
  return {
    value,
    availability,
    source: 'test',
    note: null,
  };
}

function day(
  date: string,
  count: number,
  level: ContributionCalendarDay['level'],
): ContributionCalendarDay {
  return {
    date,
    count,
    weekday: new Date(`${date}T00:00:00Z`).getUTCDay(),
    level,
    color: null,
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
    rateLimit: {
      limit: 5000,
      remaining: 4990,
      resetAtIso: null,
      rateLimited: false,
      resource: 'core',
    },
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
      note: 'Excluded from owner totals',
    },
    warnings: [],
    errors: [],
    ...overrides,
  };
}

test('formatTrackedMetricValue distinguishes unavailable from zero', () => {
  assert.equal(formatTrackedMetricValue(metric(0, 'available')), '0');
  assert.equal(formatTrackedMetricValue(metric(null, 'unavailable')), 'Unavailable');
  assert.equal(formatTrackedMetricValue(metric(1250, 'available')), '1,250');
  assert.equal(isMetricAvailable(metric(0, 'available')), true);
  assert.equal(isMetricAvailable(metric(null, 'unavailable')), false);
});

test('deriveRewindInsights filters strictly to 2026 UTC and computes streaks, months, and languages', () => {
  const report = makeReport({
    ownerContributions: {
      ...makeReport().ownerContributions,
      calendarDays: [
        day('2025-12-31', 50, 'FOURTH_QUARTILE'),
        day('2026-01-01', 2, 'FIRST_QUARTILE'),
        day('2026-01-02', 4, 'SECOND_QUARTILE'),
        day('2026-01-03', 6, 'THIRD_QUARTILE'),
        day('2026-01-04', 0, 'NONE'),
        day('2026-01-05', 1, 'FIRST_QUARTILE'),
        day('2026-03-10', 12, 'FOURTH_QUARTILE'),
        day('2026-03-11', 3, 'FIRST_QUARTILE'),
        day('2027-01-01', 99, 'FOURTH_QUARTILE'),
      ],
      repositories: [
        {
          id: 'r-old',
          name: 'old-repo',
          fullName: 'codeambarish-hash/old-repo',
          url: 'https://github.com/codeambarish-hash/old-repo',
          createdAt: '2025-11-20T00:00:00Z',
          pushedAt: '2026-02-01T00:00:00Z',
          primaryLanguage: 'Rust',
          isPrivate: false,
          isFork: false,
        },
        {
          id: 'r-1',
          name: 'alpha',
          fullName: 'codeambarish-hash/alpha',
          url: 'https://github.com/codeambarish-hash/alpha',
          createdAt: '2026-02-10T00:00:00Z',
          pushedAt: '2026-05-01T00:00:00Z',
          primaryLanguage: 'TypeScript',
          isPrivate: false,
          isFork: false,
        },
        {
          id: 'r-2',
          name: 'beta',
          fullName: 'codeambarish-hash/beta',
          url: 'https://github.com/codeambarish-hash/beta',
          createdAt: '2026-06-15T00:00:00Z',
          pushedAt: '2026-07-01T00:00:00Z',
          primaryLanguage: 'TypeScript',
          isPrivate: false,
          isFork: false,
        },
        {
          id: 'r-3',
          name: 'gamma',
          fullName: 'codeambarish-hash/gamma',
          url: 'https://github.com/codeambarish-hash/gamma',
          createdAt: '2026-08-01T00:00:00Z',
          pushedAt: '2026-08-05T00:00:00Z',
          primaryLanguage: 'Python',
          isPrivate: false,
          isFork: false,
        },
      ],
    },
  });

  const insights = deriveRewindInsights(report);
  assert.equal(insights.calendarDaysCount, 7);
  assert.equal(insights.calendarTotal, 28);
  assert.equal(insights.activeDaysCount, 6);
  assert.equal(insights.longestStreak2026, 3);
  assert.equal(insights.busiestMonth?.label, 'Mar');
  assert.equal(insights.busiestMonth?.count, 15);
  assert.equal(insights.topActiveDays[0].date, '2026-03-10');
  assert.equal(insights.topActiveDays[0].count, 12);
  assert.equal(
    insights.monthlyBuckets.reduce((sum, b) => sum + b.count, 0),
    insights.calendarTotal,
  );
  assert.equal(insights.recentRepos2026.length, 3);
  assert.equal(insights.recentRepos2026[0].name, 'gamma');
  assert.deepEqual(insights.topLanguages2026, [
    { language: 'TypeScript', count: 2 },
    { language: 'Python', count: 1 },
  ]);
});

test('deriveRewindInsights returns null busiestMonth when all days are zero', () => {
  const report = makeReport({
    ownerContributions: {
      ...makeReport().ownerContributions,
      calendarDays: [day('2026-01-01', 0, 'NONE'), day('2026-01-02', 0, 'NONE')],
    },
  });

  const insights = deriveRewindInsights(report);
  assert.equal(insights.calendarTotal, 0);
  assert.equal(insights.activeDaysCount, 0);
  assert.equal(insights.longestStreak2026, 0);
  assert.equal(insights.busiestMonth, null);
  assert.equal(insights.topActiveDays.length, 0);
  assert.equal(insights.mostActiveWeekday, null);
  assert.equal(insights.averagePerActiveDay, null);
});

test('computeVerifiedRatioPct never fabricates percentages for missing or zero denominators', () => {
  assert.equal(computeVerifiedRatioPct(metric(3), metric(4)), 75);
  assert.equal(computeVerifiedRatioPct(metric(0), metric(5)), 0);
  assert.equal(computeVerifiedRatioPct(metric(0), metric(0)), null);
  assert.equal(computeVerifiedRatioPct(metric(null, 'unavailable'), metric(4)), null);
  assert.equal(computeVerifiedRatioPct(metric(2), metric(null, 'unavailable')), null);
});

test('deriveRewindInsights computes weekday distribution and original/fork repository counts', () => {
  const report = makeReport({
    ownerContributions: {
      ...makeReport().ownerContributions,
      calendarDays: [
        day('2026-01-05', 4, 'SECOND_QUARTILE'), // Monday
        day('2026-01-12', 6, 'THIRD_QUARTILE'), // Monday
        day('2026-01-07', 3, 'FIRST_QUARTILE'), // Wednesday
      ],
      pullRequestsOpened: metric(10),
      pullRequestsMerged: metric(8),
      issuesOpened: metric(5),
      issuesClosed: metric(4),
      repositories: [
        {
          id: 'orig-1',
          name: 'studio',
          fullName: 'codeambarish-hash/studio',
          url: 'https://github.com/codeambarish-hash/studio',
          createdAt: '2026-02-01T00:00:00Z',
          pushedAt: '2026-03-01T00:00:00Z',
          primaryLanguage: 'TypeScript',
          isPrivate: false,
          isFork: false,
        },
        {
          id: 'fork-1',
          name: 'upstream-fork',
          fullName: 'codeambarish-hash/upstream-fork',
          url: 'https://github.com/codeambarish-hash/upstream-fork',
          createdAt: '2026-04-01T00:00:00Z',
          pushedAt: '2026-04-02T00:00:00Z',
          primaryLanguage: 'Go',
          isPrivate: false,
          isFork: true,
        },
      ],
    },
  });

  const insights = deriveRewindInsights(report);
  assert.equal(insights.mostActiveWeekday?.label, 'Mon');
  assert.equal(insights.mostActiveWeekday?.count, 10);
  assert.equal(insights.originalReposCount, 1);
  assert.equal(insights.forkedReposCount, 1);
  assert.equal(insights.prMergeRatePct, 80);
  assert.equal(insights.issueCloseRatePct, 80);
  assert.equal(insights.averagePerActiveDay, 4.3);
});

test('deriveCodingPersonality handles insufficient, zero, and verified active profiles honestly', () => {
  const unavailableReport = makeReport({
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
  const unavailableInsights = deriveRewindInsights(unavailableReport);
  assert.equal(
    deriveCodingPersonality(unavailableReport, unavailableInsights).status,
    'insufficient',
  );

  const zeroReport = makeReport();
  const zeroInsights = deriveRewindInsights(zeroReport);
  assert.equal(deriveCodingPersonality(zeroReport, zeroInsights).status, 'zero');

  const reviewerReport = makeReport({
    ownerContributions: {
      ...makeReport().ownerContributions,
      commits: metric(24),
      pullRequestsOpened: metric(4),
      pullRequestsMerged: metric(3),
      codeReviewsSubmitted: metric(9),
      calendarTotalContributions: metric(37),
      calendarDays: [day('2026-05-01', 10, 'THIRD_QUARTILE')],
    },
  });
  const reviewerInsights = deriveRewindInsights(reviewerReport);
  const reviewerPersonality = deriveCodingPersonality(reviewerReport, reviewerInsights);
  assert.equal(reviewerPersonality.status, 'derived');
  assert.equal(reviewerPersonality.archetype, 'The Craft Reviewer');
  assert.ok(reviewerPersonality.evidence.some((e) => e.includes('9 code reviews')));

  const shipperReport = makeReport({
    ownerContributions: {
      ...makeReport().ownerContributions,
      commits: metric(40),
      pullRequestsOpened: metric(10),
      pullRequestsMerged: metric(9),
      codeReviewsSubmitted: metric(1),
      calendarTotalContributions: metric(60),
      calendarDays: [
        day('2026-02-01', 20, 'FOURTH_QUARTILE'),
        day('2026-04-01', 20, 'FOURTH_QUARTILE'),
        day('2026-06-01', 20, 'FOURTH_QUARTILE'),
      ],
    },
  });
  const shipperInsights = deriveRewindInsights(shipperReport);
  assert.equal(
    deriveCodingPersonality(shipperReport, shipperInsights).archetype,
    'The Focused Shipper',
  );
});
