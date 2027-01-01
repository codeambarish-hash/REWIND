import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDateKeyInReportingYear,
  isWithinReportingPeriod,
  parseUtcTimestamp,
} from './dateUtils.ts';
import {
  buildValidationReport,
  deduplicateByKey,
  extractNextGitHubLink,
  normalizeContributionCalendarDays,
  normalizeIssues,
  normalizePublicEvents,
  normalizePullRequests,
  normalizeRepositoriesCreatedIn2026,
  sanitizeWebUrl,
} from './githubNormalizer.ts';
import {
  checkRateLimit,
  consumeOAuthState,
  createOAuthState,
  isAllowedRequestOrigin,
  isValidTokenFormat,
  renderOAuthCallbackHtml,
  sanitizeOAuthErrorMessage,
} from './oauthHelpers.ts';
import { buildHeatmapWeeks2026, resolveIntensity } from '../src/utils/heatmapMath.ts';

test('dateUtils enforces inclusive UTC 2026 reporting boundaries', () => {
  assert.equal(isWithinReportingPeriod('2025-12-31T23:59:59Z'), false);
  assert.equal(isWithinReportingPeriod('2026-01-01T00:00:00Z'), true);
  assert.equal(isWithinReportingPeriod('2026-06-15T12:30:00Z'), true);
  assert.equal(isWithinReportingPeriod('2026-12-31T23:59:59Z'), true);
  assert.equal(isWithinReportingPeriod('2027-01-01T00:00:00Z'), false);
  assert.equal(isWithinReportingPeriod(''), false);
  assert.equal(isWithinReportingPeriod('not-a-date'), false);
  assert.equal(parseUtcTimestamp('2026-02-01'), Date.parse('2026-02-01T00:00:00Z'));

  assert.equal(isDateKeyInReportingYear('2026-01-01'), true);
  assert.equal(isDateKeyInReportingYear('2026-12-31'), true);
  assert.equal(isDateKeyInReportingYear('2025-12-31'), false);
  assert.equal(isDateKeyInReportingYear('2027-01-01'), false);
  assert.equal(isDateKeyInReportingYear('2026-02-30'), false);
});

test('deduplicateByKey removes duplicate entries and tracks count', () => {
  const result = deduplicateByKey(
    [{ id: 'a' }, { id: 'b' }, { id: 'a' }, { id: 'c' }, { id: 'b' }],
    (x) => x.id,
  );
  assert.deepEqual(result.unique, [{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
  assert.equal(result.duplicatesRemoved, 2);
});

test('extractNextGitHubLink only permits https://api.github.com pagination URLs', () => {
  const valid =
    '<https://api.github.com/users/codeambarish-hash/repos?page=2>; rel="next", <https://api.github.com/users/codeambarish-hash/repos?page=4>; rel="last"';
  assert.equal(
    extractNextGitHubLink(valid),
    'https://api.github.com/users/codeambarish-hash/repos?page=2',
  );

  assert.equal(
    extractNextGitHubLink('<https://evil.example.com/repos?page=2>; rel="next"'),
    null,
  );
  assert.equal(
    extractNextGitHubLink('<http://api.github.com/repos?page=2>; rel="next"'),
    null,
  );
  assert.equal(extractNextGitHubLink(null), null);
});

test('normalizePullRequests filters 2026 UTC, deduplicates, and separates owner vs external', () => {
  const res = normalizePullRequests(
    [
      {
        id: 1,
        number: 10,
        title: 'Owner PR',
        html_url: 'https://github.com/codeambarish-hash/app/pull/10',
        repository_url: 'https://api.github.com/repos/codeambarish-hash/app',
        created_at: '2026-03-01T10:00:00Z',
        user: { login: 'codeambarish-hash' },
        pull_request: { merged_at: '2026-03-02T10:00:00Z' },
      },
      // Duplicate of PR #10
      {
        id: 1,
        number: 10,
        title: 'Owner PR',
        html_url: 'https://github.com/codeambarish-hash/app/pull/10',
        repository_url: 'https://api.github.com/repos/codeambarish-hash/app',
        created_at: '2026-03-01T10:00:00Z',
        user: { login: 'codeambarish-hash' },
        pull_request: { merged_at: '2026-03-02T10:00:00Z' },
      },
      // External PR received by owner repo
      {
        id: 2,
        number: 11,
        title: 'External PR',
        html_url: 'https://github.com/codeambarish-hash/app/pull/11',
        repository_url: 'https://api.github.com/repos/codeambarish-hash/app',
        created_at: '2026-04-12T08:00:00Z',
        user: { login: 'contributor-x' },
        pull_request: { merged_at: null },
      },
      // Out-of-range 2025 PR
      {
        id: 3,
        number: 9,
        title: 'Old PR',
        html_url: 'https://github.com/codeambarish-hash/app/pull/9',
        repository_url: 'https://api.github.com/repos/codeambarish-hash/app',
        created_at: '2025-12-30T08:00:00Z',
        user: { login: 'codeambarish-hash' },
        pull_request: { merged_at: null },
      },
    ],
    'codeambarish-hash',
    'created_at',
  );

  assert.equal(res.items.length, 2);
  assert.equal(res.duplicatesRemoved, 1);
  assert.equal(res.outOfRangeDropped, 1);
  assert.equal(res.items[0].isOwnerAuthored, true);
  assert.equal(res.items[0].isExternalToOwnerRepo, false);
  assert.equal(res.items[1].isOwnerAuthored, false);
  assert.equal(res.items[1].isExternalToOwnerRepo, true);
});

test('normalizeIssues excludes PR items and 2027 dates', () => {
  const res = normalizeIssues(
    [
      {
        id: 1,
        number: 5,
        title: 'Real 2026 issue',
        html_url: 'https://github.com/codeambarish-hash/app/issues/5',
        repository_url: 'https://api.github.com/repos/codeambarish-hash/app',
        created_at: '2026-05-05T10:00:00Z',
        user: { login: 'codeambarish-hash' },
      },
      {
        id: 2,
        number: 6,
        title: 'PR disguised in search issues',
        html_url: 'https://github.com/codeambarish-hash/app/pull/6',
        created_at: '2026-05-06T10:00:00Z',
        user: { login: 'codeambarish-hash' },
        pull_request: { merged_at: null },
      },
      {
        id: 3,
        number: 7,
        title: 'Future 2027 issue',
        html_url: 'https://github.com/codeambarish-hash/app/issues/7',
        created_at: '2027-01-02T00:00:00Z',
        user: { login: 'codeambarish-hash' },
      },
    ],
    'codeambarish-hash',
    'created_at',
  );

  assert.equal(res.items.length, 1);
  assert.equal(res.outOfRangeDropped, 1);
  assert.equal(res.items[0].number, 5);
});

test('normalizeRepositoriesCreatedIn2026 keeps only repos created inside 2026', () => {
  const res = normalizeRepositoriesCreatedIn2026([
    {
      id: 1,
      name: 'old-repo',
      full_name: 'codeambarish-hash/old-repo',
      html_url: 'https://github.com/codeambarish-hash/old-repo',
      created_at: '2024-08-10T00:00:00Z',
    },
    {
      id: 2,
      name: 'rewind-2026',
      full_name: 'codeambarish-hash/rewind-2026',
      html_url: 'https://github.com/codeambarish-hash/rewind-2026',
      created_at: '2026-02-14T15:00:00Z',
    },
  ]);

  assert.equal(res.items.length, 1);
  assert.equal(res.outOfRangeDropped, 1);
  assert.equal(res.items[0].name, 'rewind-2026');
});

test('normalizePublicEvents classifies non-contribution events separately', () => {
  const res = normalizePublicEvents([
    {
      id: 'e1',
      type: 'WatchEvent',
      created_at: '2026-08-01T12:00:00Z',
      repo: { name: 'org/repo' },
      actor: { login: 'codeambarish-hash' },
    },
    {
      id: 'e2',
      type: 'ForkEvent',
      created_at: '2026-08-02T12:00:00Z',
      repo: { name: 'org/repo2' },
      actor: { login: 'codeambarish-hash' },
    },
    {
      id: 'e3',
      type: 'PushEvent',
      created_at: '2026-08-03T12:00:00Z',
      repo: { name: 'codeambarish-hash/app' },
      actor: { login: 'codeambarish-hash' },
    },
    {
      id: 'e4',
      type: 'WatchEvent',
      created_at: '2025-11-01T12:00:00Z',
      repo: { name: 'org/old' },
      actor: { login: 'codeambarish-hash' },
    },
  ]);

  assert.equal(res.items.length, 3);
  assert.equal(res.nonContributionEvents.length, 2);
  assert.deepEqual(res.nonContributionByType, { WatchEvent: 1, ForkEvent: 1 });
  assert.equal(res.outOfRangeDropped, 1);
});

test('normalizeContributionCalendarDays filters out non-2026 days', () => {
  const res = normalizeContributionCalendarDays([
    { date: '2025-12-31', contributionCount: 4, weekday: 3 },
    { date: '2026-01-01', contributionCount: 0, weekday: 4 },
    { date: '2026-01-02', contributionCount: 3, weekday: 5 },
    { date: '2026-01-02', contributionCount: 3, weekday: 5 },
    { date: '2027-01-01', contributionCount: 2, weekday: 5 },
  ]);

  assert.equal(res.items.length, 2);
  assert.equal(res.duplicatesRemoved, 1);
  assert.equal(res.outOfRangeDropped, 2);
  assert.equal(res.items[0].count, 0);
});

test('OAuth CSRF state is single-use and bound to browser nonce', () => {
  const { state, nonce } = createOAuthState();
  // Wrong nonce must fail and consume state
  assert.equal(consumeOAuthState(state, 'wrong-nonce'), false);
  // Reusing state after consumption must fail
  assert.equal(consumeOAuthState(state, nonce), false);

  const valid = createOAuthState();
  assert.equal(consumeOAuthState(valid.state, valid.nonce), true);
  // Second use must fail
  assert.equal(consumeOAuthState(valid.state, valid.nonce), false);
});

test('buildValidationReport counts unavailable vs available metrics accurately', () => {
  const unavailable = { availability: 'unavailable' as const, value: null, source: 'test', note: null };
  const zeroAvailable = { availability: 'available' as const, value: 0, source: 'test', note: null };
  const partial = { availability: 'partial' as const, value: 2, source: 'test', note: null };

  const validation = buildValidationReport({
    report: {
      ownerContributions: {
        commits: unavailable,
        pullRequestsOpened: zeroAvailable,
        pullRequestsMerged: zeroAvailable,
        issuesOpened: zeroAvailable,
        issuesClosed: zeroAvailable,
        codeReviewsSubmitted: unavailable,
        repositoriesCreated: zeroAvailable,
        contributionCalendarDays: unavailable,
        calendarTotalContributions: unavailable,
        totalRestrictedContributionsExcluded: true,
        pullRequests: [],
        issues: [],
        repositories: [],
        calendarDays: [],
      },
      repositoryReceivedActivity: {
        externalPullRequestsOpened: zeroAvailable,
        externalIssuesOpened: zeroAvailable,
        pullRequests: [],
        issues: [],
      },
      nonContributionEvents: {
        eventsCount: partial,
        eventsByType: {},
        records: [],
        note: '',
      },
      pagination: [
        { endpoint: 'a', pagesFetched: 1, itemsFetched: 0, completed: true, truncatedReason: null },
      ],
    },
    invalidDateRecordsDropped: 1,
    outOfRangeRecordsDropped: 2,
    duplicatesRemoved: 3,
    missingFieldRecords: 0,
  });

  assert.equal(validation.allDatesWithin2026, true);
  assert.equal(validation.unavailableMetricsCount, 4);
  assert.equal(validation.partialMetricsCount, 1);
  assert.equal(validation.duplicatesRemoved, 3);
  assert.equal(validation.paginationCompletedAll, true);
});

test('normalizePullRequests does not fall back to closed_at when merged_at is missing', () => {
  const res = normalizePullRequests(
    [
      {
        id: 101,
        number: 42,
        title: 'Closed but not merged PR',
        html_url: 'https://github.com/codeambarish-hash/app/pull/42',
        repository_url: 'https://api.github.com/repos/codeambarish-hash/app',
        created_at: '2026-04-01T10:00:00Z',
        closed_at: '2026-04-02T10:00:00Z',
        user: { login: 'codeambarish-hash' },
        pull_request: { merged_at: null },
      },
      {
        id: 102,
        number: 43,
        title: 'Actually merged PR',
        html_url: 'https://github.com/codeambarish-hash/app/pull/43',
        repository_url: 'https://api.github.com/repos/codeambarish-hash/app',
        created_at: '2025-12-28T10:00:00Z',
        closed_at: '2026-01-03T10:00:00Z',
        user: { login: 'codeambarish-hash' },
        pull_request: { merged_at: '2026-01-03T10:00:00Z' },
      },
    ],
    'codeambarish-hash',
    'merged_at',
  );

  assert.equal(res.items.length, 1);
  assert.equal(res.items[0].number, 43);
  assert.equal(res.invalidDateDropped, 1);
  assert.equal(res.missingFieldRecords, 1);
});

test('normalizeRepositoriesCreatedIn2026 produces deterministic fallback ID when id and full_name are omitted', () => {
  const raw = [
    {
      name: 'nameless-org-repo',
      created_at: '2026-06-15T00:00:00Z',
    },
  ];
  const first = normalizeRepositoriesCreatedIn2026(raw);
  const second = normalizeRepositoriesCreatedIn2026(raw);
  assert.equal(first.items[0].id, second.items[0].id);
  assert.equal(first.items[0].id, 'nameless-org-repo:2026-06-15T00:00:00Z');
});

test('buildValidationReport validates PR and issue timestamps including cross-year merges', () => {
  const zeroAvailable = { availability: 'available' as const, value: 0, source: 'test', note: null };
  const baseOwner = {
    commits: zeroAvailable,
    pullRequestsOpened: zeroAvailable,
    pullRequestsMerged: zeroAvailable,
    issuesOpened: zeroAvailable,
    issuesClosed: zeroAvailable,
    codeReviewsSubmitted: zeroAvailable,
    repositoriesCreated: zeroAvailable,
    contributionCalendarDays: zeroAvailable,
    calendarTotalContributions: zeroAvailable,
    totalRestrictedContributionsExcluded: false,
    pullRequests: [],
    issues: [],
    repositories: [],
    calendarDays: [],
  };

  const validCrossYear = buildValidationReport({
    report: {
      ownerContributions: {
        ...baseOwner,
        pullRequests: [
          {
            id: '1',
            number: 1,
            repoFullName: 'codeambarish-hash/app',
            authorLogin: 'codeambarish-hash',
            title: 'Merged in 2026',
            url: 'https://github.com/codeambarish-hash/app/pull/1',
            createdAt: '2025-12-28T00:00:00Z',
            mergedAt: '2026-01-02T00:00:00Z',
            closedAt: '2026-01-02T00:00:00Z',
            isOwnerAuthored: true,
            isExternalToOwnerRepo: false,
          },
        ],
      },
      repositoryReceivedActivity: {
        externalPullRequestsOpened: zeroAvailable,
        externalIssuesOpened: zeroAvailable,
        pullRequests: [],
        issues: [],
      },
      nonContributionEvents: {
        eventsCount: zeroAvailable,
        eventsByType: {},
        records: [],
        note: '',
      },
      pagination: [],
    },
    invalidDateRecordsDropped: 0,
    outOfRangeRecordsDropped: 0,
    duplicatesRemoved: 0,
    missingFieldRecords: 0,
  });
  assert.equal(validCrossYear.allDatesWithin2026, true);

  const invalidExternalIssue = buildValidationReport({
    report: {
      ownerContributions: baseOwner,
      repositoryReceivedActivity: {
        externalPullRequestsOpened: zeroAvailable,
        externalIssuesOpened: zeroAvailable,
        pullRequests: [],
        issues: [
          {
            id: '9',
            number: 9,
            repoFullName: 'codeambarish-hash/app',
            authorLogin: 'other-user',
            title: 'Old 2025 issue',
            url: 'https://github.com/codeambarish-hash/app/issues/9',
            createdAt: '2025-11-01T00:00:00Z',
            closedAt: null,
            isOwnerAuthored: false,
            isExternalToOwnerRepo: true,
          },
        ],
      },
      nonContributionEvents: {
        eventsCount: zeroAvailable,
        eventsByType: {},
        records: [],
        note: '',
      },
      pagination: [],
    },
    invalidDateRecordsDropped: 0,
    outOfRangeRecordsDropped: 0,
    duplicatesRemoved: 0,
    missingFieldRecords: 0,
  });
  assert.equal(invalidExternalIssue.allDatesWithin2026, false);
});

test('normalizeContributionCalendarDays preserves valid contributionLevel and hex color', () => {
  const res = normalizeContributionCalendarDays([
    {
      date: '2026-02-10',
      contributionCount: 5,
      weekday: 2,
      contributionLevel: 'THIRD_QUARTILE',
      color: '#30a14e',
    },
    {
      date: '2026-02-11',
      contributionCount: 0,
      weekday: 3,
      contributionLevel: 'INVALID_ENUM',
      color: 'javascript:alert(1)',
    },
  ]);

  assert.equal(res.items.length, 2);
  assert.equal(res.items[0].level, 'THIRD_QUARTILE');
  assert.equal(res.items[0].color, '#30a14e');
  assert.equal(res.items[1].level, null);
  assert.equal(res.items[1].color, null);
});

test('buildHeatmapWeeks2026 generates 53 UTC week columns and ignores non-2026 days', () => {
  const grid = buildHeatmapWeeks2026([
    { date: '2025-12-31', count: 10, weekday: 3, level: 'FOURTH_QUARTILE', color: null },
    { date: '2026-01-01', count: 0, weekday: 4, level: 'NONE', color: null },
    { date: '2026-03-14', count: 6, weekday: 6, level: 'THIRD_QUARTILE', color: null },
    { date: '2026-12-31', count: 12, weekday: 4, level: 'FOURTH_QUARTILE', color: null },
    { date: '2027-01-01', count: 9, weekday: 5, level: 'FOURTH_QUARTILE', color: null },
  ]);

  assert.equal(grid.weeks.length, 53);
  // 2026-01-01 is Thursday (row 4), so rows 0..3 in week 0 are null padding
  assert.equal(grid.weeks[0][0], null);
  assert.equal(grid.weeks[0][3], null);
  assert.equal(grid.weeks[0][4]?.date, '2026-01-01');
  // 2026-12-31 is Thursday (row 4), so rows 5..6 in week 52 are null padding
  assert.equal(grid.weeks[52][4]?.date, '2026-12-31');
  assert.equal(grid.weeks[52][5], null);
  assert.equal(grid.weeks[52][6], null);

  assert.equal(grid.totalContributions, 18);
  assert.equal(grid.activeDays, 2);
  assert.equal(grid.daysRecorded, 3);
  assert.equal(grid.maxDailyCount, 12);
  assert.equal(grid.monthLabels.length, 12);
  assert.equal(grid.monthLabels[0].label, 'Jan');
  assert.equal(grid.monthLabels[11].label, 'Dec');

  // Relative fallback intensity when level is missing (legacy cached report)
  assert.equal(resolveIntensity(0, null, 12), 0);
  assert.equal(resolveIntensity(3, null, 12), 1);
  assert.equal(resolveIntensity(6, null, 12), 2);
  assert.equal(resolveIntensity(9, null, 12), 3);
  assert.equal(resolveIntensity(12, null, 12), 4);
});

test('sanitizeWebUrl blocks unsafe schemes and preserves valid GitHub URLs', () => {
  assert.equal(
    sanitizeWebUrl('https://github.com/codeambarish-hash/rewind-2026'),
    'https://github.com/codeambarish-hash/rewind-2026',
  );
  assert.equal(sanitizeWebUrl('http://example.com/repo'), 'http://example.com/repo');
  assert.equal(sanitizeWebUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeWebUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeWebUrl('not-a-url'), '');
  assert.equal(sanitizeWebUrl(null), '');
});

test('OAuth security helpers enforce token format, error sanitization, rate limiting, origin checks, and safe HTML escaping', () => {
  const { state, nonce } = createOAuthState();
  assert.equal(isValidTokenFormat(state), true);
  assert.equal(isValidTokenFormat(nonce), true);
  assert.equal(isValidTokenFormat('short'), false);
  assert.equal(isValidTokenFormat('Z'.repeat(64)), false);
  assert.equal(consumeOAuthState('invalid', nonce), false);
  assert.equal(consumeOAuthState(state, nonce), true);
  // Single-use replay rejected
  assert.equal(consumeOAuthState(state, nonce), false);

  const sanitized = sanitizeOAuthErrorMessage('Bad\n\r\terror\u0000' + 'x'.repeat(250));
  assert.equal(/[\u0000-\u001F\u007F]/.test(sanitized), false);
  assert.ok(sanitized.length <= 180);

  const html = renderOAuthCallbackHtml(false, '</script><script>alert(1)</script>');
  assert.equal(html.includes('</script><script>'), false);
  assert.ok(html.includes('\\u003c/script\\u003e'));

  const prevAppUrl = process.env['APP_URL'];
  process.env['APP_URL'] = 'https://rewind.example.com';
  try {
    assert.equal(isAllowedRequestOrigin('https://rewind.example.com'), true);
    assert.equal(isAllowedRequestOrigin('https://evil.example.com'), false);
    assert.equal(isAllowedRequestOrigin(undefined), false);
  } finally {
    if (prevAppUrl === undefined) {
      delete process.env['APP_URL'];
    } else {
      process.env['APP_URL'] = prevAppUrl;
    }
  }

  const rlKey = `unit-test-rl-${Date.now()}`;
  const r1 = checkRateLimit(rlKey, 2, 10_000);
  const r2 = checkRateLimit(rlKey, 2, 10_000);
  const r3 = checkRateLimit(rlKey, 2, 10_000);
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.ok(r3.retryAfterSeconds >= 1);
});
