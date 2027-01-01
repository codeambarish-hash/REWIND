import assert from 'node:assert/strict';
import test from 'node:test';
import type { GitHubActivityReport } from '../../server/githubTypes';
import { buildDeveloperStoryPackage } from './developerStoryEngine';

function createBaseReport(overrides?: Partial<GitHubActivityReport>): GitHubActivityReport {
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
    collectedAtIso: '2026-12-20T12:00:00Z',
    grantedScope: 'read:user',
    targetProfile: {
      login: 'codeambarish-hash',
      name: 'Ambarish K',
      avatarUrl: null,
      profileUrl: 'https://github.com/codeambarish-hash',
    },
    ownerContributions: {
      commits: { availability: 'available', value: 180, source: 'GraphQL', note: null },
      pullRequestsOpened: { availability: 'available', value: 8, source: 'REST Search', note: null },
      pullRequestsMerged: { availability: 'available', value: 6, source: 'REST Search', note: null },
      issuesOpened: { availability: 'available', value: 5, source: 'REST Search', note: null },
      issuesClosed: { availability: 'available', value: 4, source: 'REST Search', note: null },
      codeReviewsSubmitted: { availability: 'available', value: 4, source: 'GraphQL', note: null },
      repositoriesCreated: { availability: 'available', value: 3, source: 'REST Repos', note: null },
      contributionCalendarDays: { availability: 'available', value: 30, source: 'GraphQL', note: null },
      calendarTotalContributions: { availability: 'available', value: 95, source: 'GraphQL', note: null },
      totalRestrictedContributionsExcluded: true,
      pullRequests: [
        {
          id: 'pr-1',
          number: 1,
          repoFullName: 'codeambarish-hash/alpha',
          authorLogin: 'codeambarish-hash',
          title: 'Initial release',
          url: 'https://github.com/codeambarish-hash/alpha/pull/1',
          createdAt: '2026-02-10T00:00:00Z',
          mergedAt: '2026-02-12T00:00:00Z',
          closedAt: '2026-02-12T00:00:00Z',
          isOwnerAuthored: true,
          isExternalToOwnerRepo: false,
        },
        {
          id: 'pr-2',
          number: 9,
          repoFullName: 'external/tooling',
          authorLogin: 'codeambarish-hash',
          title: 'Docs fix',
          url: 'https://github.com/external/tooling/pull/9',
          createdAt: '2026-05-04T00:00:00Z',
          mergedAt: '2026-05-05T00:00:00Z',
          closedAt: '2026-05-05T00:00:00Z',
          isOwnerAuthored: true,
          isExternalToOwnerRepo: true,
        },
      ],
      issues: [
        {
          id: 'iss-1',
          number: 2,
          repoFullName: 'codeambarish-hash/alpha',
          authorLogin: 'codeambarish-hash',
          title: 'Polish chart labels',
          url: 'https://github.com/codeambarish-hash/alpha/issues/2',
          createdAt: '2026-02-15T00:00:00Z',
          closedAt: '2026-02-17T00:00:00Z',
          isOwnerAuthored: true,
          isExternalToOwnerRepo: false,
        },
      ],
      repositories: [
        {
          id: 'r-2025',
          name: 'legacy-app',
          fullName: 'codeambarish-hash/legacy-app',
          url: 'https://github.com/codeambarish-hash/legacy-app',
          createdAt: '2025-11-01T00:00:00Z',
          pushedAt: '2025-12-20T00:00:00Z',
          primaryLanguage: 'Ruby',
          isPrivate: false,
          isFork: false,
        },
        {
          id: 'r-1',
          name: 'alpha',
          fullName: 'codeambarish-hash/alpha',
          url: 'https://github.com/codeambarish-hash/alpha',
          createdAt: '2026-02-01T00:00:00Z',
          pushedAt: '2026-06-01T00:00:00Z',
          primaryLanguage: 'TypeScript',
          isPrivate: false,
          isFork: false,
          description: 'Core project',
          languages: { TypeScript: 45000, CSS: 5000 },
        },
        {
          id: 'r-2',
          name: 'beta',
          fullName: 'codeambarish-hash/beta',
          url: 'https://github.com/codeambarish-hash/beta',
          createdAt: '2026-04-12T00:00:00Z',
          pushedAt: '2026-04-20T00:00:00Z',
          primaryLanguage: 'Python',
          isPrivate: false,
          isFork: false,
          languages: { Python: 18000 },
        },
        {
          id: 'r-3',
          name: 'gamma',
          fullName: 'codeambarish-hash/gamma',
          url: 'https://github.com/codeambarish-hash/gamma',
          createdAt: '2026-08-03T00:00:00Z',
          pushedAt: '2026-08-10T00:00:00Z',
          primaryLanguage: 'JavaScript',
          isPrivate: false,
          isFork: false,
          languages: { JavaScript: 12000 },
        },
      ],
      calendarDays: [
        { date: '2025-12-31', count: 99, weekday: 3, level: 'FOURTH_QUARTILE', color: '#6BA4FF' },
        ...Array.from({ length: 20 }, (_, i) => {
          const day = String(i + 1).padStart(2, '0');
          return {
            date: `2026-01-${day}`,
            count: i % 2 === 0 ? 4 : 3,
            weekday: new Date(Date.UTC(2026, 0, i + 1)).getUTCDay(),
            level: 'SECOND_QUARTILE' as const,
            color: '#1746B5',
          };
        }),
        ...Array.from({ length: 10 }, (_, i) => {
          const day = String(i + 1).padStart(2, '0');
          return {
            date: `2026-06-${day}`,
            count: i === 2 ? 9 : 2,
            weekday: new Date(Date.UTC(2026, 5, i + 1)).getUTCDay(),
            level: (i === 2 ? 'FOURTH_QUARTILE' : 'FIRST_QUARTILE') as 'FOURTH_QUARTILE' | 'FIRST_QUARTILE',
            color: '#1D5BFF',
          };
        }),
        { date: '2027-01-01', count: 77, weekday: 5, level: 'FOURTH_QUARTILE', color: '#6BA4FF' },
      ],
    },
    repositoryReceivedActivity: {
      externalPullRequestsOpened: { availability: 'available', value: 1, source: 'REST Search', note: null },
      externalIssuesOpened: { availability: 'available', value: 2, source: 'REST Search', note: null },
      pullRequests: [],
      issues: [],
    },
    nonContributionEvents: {
      eventsCount: { availability: 'available', value: 0, source: 'REST Events', note: null },
      eventsByType: {},
      records: [],
      note: 'None',
    },
    pagination: [],
    rateLimit: { limit: 5000, remaining: 4900, resetAtIso: null, rateLimited: false },
    validation: {
      allDatesWithin2026: true,
      invalidDateRecordsDropped: 0,
      outOfRangeRecordsDropped: 0,
      duplicatesRemoved: 0,
      missingFieldRecords: 0,
      paginationCompletedAll: true,
      unavailableMetricsCount: 0,
      partialMetricsCount: 0,
      checkedAtIso: '2026-12-20T12:00:00Z',
    },
    warnings: [],
    errors: [],
    ...overrides,
  };
}

test('buildDeveloperStoryPackage generates 7 grounded chapters, 7 insights, multi-trait evolution, and ignores 2025/2027 data', () => {
  const pkg = buildDeveloperStoryPackage(createBaseReport(), null);

  assert.equal(pkg.generationMode, 'local-deterministic');
  assert.equal(pkg.status, 'ready');
  assert.equal(pkg.chapters.length, 7);
  assert.equal(pkg.insights.length, 7);

  // Strict 2026 filtering: 2025-12-31 and 2027-01-01 must NOT appear
  assert.equal(pkg.chapters[0].statValue, '2026-01-01');
  assert.equal(pkg.chapters[6].statValue, '2026-06-10');
  assert.equal(pkg.repositoryTimeline.length, 3);
  assert.ok(pkg.repositoryTimeline.every((r) => r.createdAtDate.startsWith('2026-')));
  assert.ok(!pkg.repositoryTimeline.some((r) => r.name === 'legacy-app'));

  // Evidence attached to every single insight card
  assert.ok(pkg.insights.every((card) => card.evidence.trim().length > 0 && card.source.trim().length > 0));

  // Multiple supported traits unlocked cleanly
  const traitIds = pkg.evolution.traits.map((t) => t.id);
  assert.ok(traitIds.includes('consistent-builder'));
  assert.ok(traitIds.includes('project-architect'));
  assert.ok(traitIds.includes('open-source-explorer'));
  assert.ok(traitIds.includes('multi-language-developer'));
  assert.ok(traitIds.includes('collaborative-developer'));
  assert.ok(traitIds.includes('issue-resolver'));

  // Final closing chapter fields populated accurately
  assert.equal(pkg.finalReveal.heading, 'THIS WAS YOUR 2026 IN CODE.');
  assert.equal(pkg.finalReveal.mostActiveRepository, 'alpha');
  assert.equal(pkg.finalReveal.topLanguage, 'TypeScript');
  assert.equal(pkg.finalReveal.totalCommits, '180');
});

test('buildDeveloperStoryPackage refuses to invent personality traits or fake milestones when metrics are unavailable', () => {
  const unavailable = { availability: 'unavailable' as const, value: null, source: 'Unavailable', note: 'API limit' };
  const report = createBaseReport({
    ownerContributions: {
      commits: unavailable,
      pullRequestsOpened: unavailable,
      pullRequestsMerged: unavailable,
      issuesOpened: unavailable,
      issuesClosed: unavailable,
      codeReviewsSubmitted: unavailable,
      repositoriesCreated: unavailable,
      contributionCalendarDays: unavailable,
      calendarTotalContributions: unavailable,
      totalRestrictedContributionsExcluded: true,
      pullRequests: [],
      issues: [],
      repositories: [],
      calendarDays: [],
    },
    repositoryReceivedActivity: {
      externalPullRequestsOpened: unavailable,
      externalIssuesOpened: unavailable,
      pullRequests: [],
      issues: [],
    },
  });

  const pkg = buildDeveloperStoryPackage(report, null);
  assert.equal(pkg.status, 'insufficient');
  assert.equal(pkg.evolution.traits.length, 0);
  assert.equal(pkg.achievements.length, 0);
  assert.equal(pkg.repositoryTimeline.length, 0);
  assert.equal(pkg.finalReveal.totalContributions, 'Unavailable');
  assert.equal(pkg.finalReveal.totalCommits, 'Unavailable');
  assert.equal(pkg.finalReveal.topLanguage, 'Unavailable');
  assert.equal(pkg.finalReveal.mostActiveRepository, 'None verified');
  assert.equal(pkg.finalReveal.biggestMilestone, 'None verified');
  assert.ok(pkg.disclosure.toLowerCase().includes('no external paid ai api'));
});

test('buildDeveloperStoryPackage handles genuine zero activity cleanly without forcing traits', () => {
  const zero = (source: string) => ({ availability: 'available' as const, value: 0, source, note: null });
  const report = createBaseReport({
    ownerContributions: {
      commits: zero('GraphQL'),
      pullRequestsOpened: zero('REST Search'),
      pullRequestsMerged: zero('REST Search'),
      issuesOpened: zero('REST Search'),
      issuesClosed: zero('REST Search'),
      codeReviewsSubmitted: zero('GraphQL'),
      repositoriesCreated: zero('REST Repos'),
      contributionCalendarDays: { availability: 'available', value: 14, source: 'GraphQL', note: null },
      calendarTotalContributions: zero('GraphQL'),
      totalRestrictedContributionsExcluded: true,
      pullRequests: [],
      issues: [],
      repositories: [],
      calendarDays: Array.from({ length: 14 }, (_, i) => ({
        date: `2026-03-${String(i + 1).padStart(2, '0')}`,
        count: 0,
        weekday: new Date(Date.UTC(2026, 2, i + 1)).getUTCDay(),
        level: 'NONE' as const,
        color: '#091224',
      })),
    },
  });

  const pkg = buildDeveloperStoryPackage(report, null);
  assert.equal(pkg.status, 'zero');
  assert.equal(pkg.evolution.traits.length, 0);
  assert.equal(pkg.finalReveal.totalContributions, '0');
  assert.equal(pkg.finalReveal.totalCommits, '0');
});
