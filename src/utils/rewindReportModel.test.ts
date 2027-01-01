import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  ContributionCalendarDay,
  GitHubActivityReport,
  TrackedMetric,
} from '../../server/githubTypes';
import { buildHeatmapWeeks2026 } from './heatmapMath';
import { buildRewindReportModel } from './rewindReportModel';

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

function createReport(overrides?: Partial<GitHubActivityReport>): GitHubActivityReport {
  return {
    targetUsername: 'codeambarish-hash',
    connectedUsername: 'codeambarish-hash',
    accountMatchesTarget: true,
    targetProfile: {
      login: 'codeambarish-hash',
      name: 'Ambarish Kumar',
      avatarUrl: null,
      profileUrl: 'https://github.com/codeambarish-hash',
      bio: 'Full-stack engineer',
      publicRepos: 30,
      followers: 40,
      following: 20,
    },
    reportingPeriod: {
      year: 2026,
      startIso: '2026-01-01T00:00:00Z',
      endIso: '2026-12-31T23:59:59Z',
      timezone: 'UTC',
    },
    collectedAtIso: '2026-12-31T18:00:00Z',
    grantedScope: 'read:user',
    rateLimit: { limit: 5000, remaining: 4800, resetAtIso: null, rateLimited: false },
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
      commits: metric(120),
      pullRequestsOpened: metric(6),
      pullRequestsMerged: metric(4),
      issuesOpened: metric(3),
      issuesClosed: metric(2),
      codeReviewsSubmitted: metric(2),
      repositoriesCreated: metric(2),
      contributionCalendarDays: metric(60),
      calendarTotalContributions: metric(150),
      totalRestrictedContributionsExcluded: true,
      pullRequests: [
        {
          id: 'p1',
          number: 1,
          repoFullName: 'codeambarish-hash/alpha',
          authorLogin: 'codeambarish-hash',
          title: 'Initial PR',
          url: 'https://github.com/codeambarish-hash/alpha/pull/1',
          createdAt: '2026-02-01T00:00:00Z',
          mergedAt: '2026-02-02T00:00:00Z',
          closedAt: '2026-02-02T00:00:00Z',
          isOwnerAuthored: true,
          isExternalToOwnerRepo: false,
        },
        {
          id: 'p2',
          number: 2,
          repoFullName: 'external/contrib-repo',
          authorLogin: 'codeambarish-hash',
          title: 'Upstream fix',
          url: 'https://github.com/external/contrib-repo/pull/2',
          createdAt: '2026-03-01T00:00:00Z',
          mergedAt: null,
          closedAt: null,
          isOwnerAuthored: true,
          isExternalToOwnerRepo: true,
        },
      ],
      issues: [],
      repositories: [
        {
          id: 'r1',
          name: 'alpha',
          fullName: 'codeambarish-hash/alpha',
          url: 'https://github.com/codeambarish-hash/alpha',
          createdAt: '2026-01-10T00:00:00Z',
          pushedAt: '2026-12-10T00:00:00Z',
          primaryLanguage: 'TypeScript',
          isPrivate: false,
          isFork: false,
          stargazersCount: 10,
          forksCount: 3,
          languages: { TypeScript: 50000, CSS: 5000 },
        },
        {
          id: 'r2',
          name: 'beta',
          fullName: 'codeambarish-hash/beta',
          url: 'https://github.com/codeambarish-hash/beta',
          createdAt: '2026-05-12T00:00:00Z',
          pushedAt: '2026-11-12T00:00:00Z',
          primaryLanguage: 'Go',
          isPrivate: false,
          isFork: false,
          stargazersCount: 4,
          forksCount: 1,
          languages: { Go: 22000 },
        },
      ],
      calendarDays: [
        day('2026-01-05', 0),
        day('2026-01-06', 4),
        day('2026-02-10', 1),
        day('2026-02-11', 2),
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

test('buildHeatmapWeeks2026 distinguishes recorded zero days from unrecorded unavailable days', () => {
  const grid = buildHeatmapWeeks2026([day('2026-01-05', 0), day('2026-01-06', 3)]);
  const flat = grid.weeks.flat().filter((c): c is NonNullable<typeof c> => c !== null);
  assert.equal(flat.length, 365);

  const zeroRecorded = flat.find((c) => c.date === '2026-01-05');
  const activeRecorded = flat.find((c) => c.date === '2026-01-06');
  const missingDay = flat.find((c) => c.date === '2026-06-15');

  assert.equal(zeroRecorded?.isRecorded, true);
  assert.equal(zeroRecorded?.count, 0);
  assert.equal(activeRecorded?.isRecorded, true);
  assert.equal(activeRecorded?.count, 3);
  assert.equal(missingDay?.isRecorded, false);
});

test('buildRewindReportModel separates contributions from commits and computes least active month', () => {
  const model = buildRewindReportModel(createReport(), null);

  assert.equal(model.filenameSlug, 'github-rewind-2026-codeambarish-hash');
  assert.equal(model.header.title, 'MY GITHUB REWIND 2026');
  assert.equal(model.activityOverview.totalContributions.value, 150);
  assert.equal(model.activityOverview.totalCommits.value, 120);
  assert.notEqual(
    model.activityOverview.totalContributions.value,
    model.activityOverview.totalCommits.value,
  );
  // 3 distinct repos: alpha (created + PR), beta (created), external/contrib-repo (PR)
  assert.equal(model.activityOverview.repositoriesContributedTo.value, 3);
  assert.equal(model.monthlyActivity.busiestMonth?.label, 'Jan');
  assert.equal(model.monthlyActivity.leastActiveMonth?.label, 'Feb');
  assert.equal(model.heatmap.unrecordedDays, 361);
  assert.equal(model.finalSummary.heading, 'YOUR 2026 IN CODE');
});

test('buildRewindReportModel reports Unavailable honestly when metrics and calendar are missing', () => {
  const base = createReport();
  const report = createReport({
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

  const model = buildRewindReportModel(report, null);
  assert.equal(model.activityOverview.totalContributions.formatted, 'Unavailable');
  assert.equal(model.activityOverview.totalCommits.formatted, 'Unavailable');
  assert.equal(model.activityOverview.activeDays.formatted, 'Unavailable');
  assert.equal(model.activityOverview.longestStreak.formatted, 'Unavailable');
  assert.equal(model.activityOverview.repositoriesContributedTo.formatted, 'Unavailable');
  assert.equal(model.heatmap.available, false);
  assert.equal(model.monthlyActivity.available, false);
  assert.equal(model.monthlyActivity.busiestMonth, null);
  assert.equal(model.monthlyActivity.leastActiveMonth, null);
  assert.equal(model.identityAndAchievements.personality.status, 'insufficient');
});
