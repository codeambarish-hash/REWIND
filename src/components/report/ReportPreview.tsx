import { memo, useMemo, useState } from 'react';
import { ExternalLink, GitFork, Star } from 'lucide-react';
import { formatUtcDateLabel, type HeatmapCell, type IntensityLevel } from '../../utils/heatmapMath';
import { getMonogramInitials } from '../../utils/reportAvatar';
import type { RewindReportModel } from '../../utils/rewindReportModel';

interface ReportPreviewProps {
  model: RewindReportModel;
  includeAiStory?: boolean;
}

const INTENSITY_CLASSES: Record<IntensityLevel, string> = {
  0: 'bg-[#091224] border-white/[0.08]',
  1: 'bg-[#0E2B6E] border-[#1D5BFF]/30',
  2: 'bg-[#1746B5] border-[#4F8BFF]/40',
  3: 'bg-[#1D5BFF] border-[#78ADFF]/55',
  4: 'bg-[#6BA4FF] border-[#CBE0FF]/75',
};

const LANG_COLORS = [
  '#3B82F6',
  '#60A5FA',
  '#2563EB',
  '#93C5FD',
  '#1D4ED8',
  '#BFDBFE',
  '#7DD3FC',
] as const;

const WEEKDAY_ROWS: Array<{ row: number; label: string }> = [
  { row: 1, label: 'Mon' },
  { row: 3, label: 'Wed' },
  { row: 5, label: 'Fri' },
];

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${bytes} B`;
}

export const ReportPreview = memo(function ReportPreview({
  model,
  includeAiStory = true,
}: ReportPreviewProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);

  const monthByWeek = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of model.heatmap.monthLabels) {
      map.set(m.weekIndex, m.label);
    }
    return map;
  }, [model.heatmap.monthLabels]);

  const langDenom = model.languages.hasByteBreakdown
    ? model.languages.totalBytes
    : model.languages.distribution.reduce((sum, entry) => sum + entry.repoCount, 0);

  const prMax = Math.max(
    1,
    model.collaboration.pullRequestsOpened.value ?? 0,
    model.collaboration.pullRequestsMerged.value ?? 0,
  );
  const issMax = Math.max(
    1,
    model.collaboration.issuesOpened.value ?? 0,
    model.collaboration.issuesClosed.value ?? 0,
  );

  return (
    <div
      className="space-y-6 rounded-2xl border border-white/[0.11] bg-[#040814] p-5 sm:p-8 lg:p-10"
      data-testid="rewind-report-preview"
    >
      {/* Report Header: Circular avatar pinned TOP LEFT */}
      <header className="quorum-glass-panel rounded-xl p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4 sm:gap-6">
            {/* Circular cropped avatar (never stretched) */}
            {model.header.avatarUrl && !avatarFailed ? (
              <img
                src={model.header.avatarUrl}
                alt={`${model.header.login} circular profile portrait`}
                width={88}
                height={88}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                data-testid="report-header-avatar"
                className="h-[72px] w-[72px] shrink-0 rounded-full border-2 border-[#7BA9FF]/70 object-cover sm:h-[88px] sm:w-[88px]"
              />
            ) : (
              <div
                aria-hidden="true"
                data-testid="report-header-avatar"
                className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full border-2 border-[#7BA9FF]/70 bg-[#0C1A38] font-display text-xl font-bold text-[#E8F0FF] sm:h-[88px] sm:w-[88px] sm:text-2xl"
              >
                {getMonogramInitials(model.header.displayName, model.header.login)}
              </div>
            )}

            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
                {model.header.title}
              </p>
              <h3 className="mt-1 break-words font-display text-2xl font-bold tracking-tight text-[#F2F6FF] sm:text-3xl">
                {model.header.displayName}
              </h3>
              <p className="mt-0.5 break-all font-mono text-xs text-[#9FB3D4] sm:text-sm">
                @{model.header.login}
              </p>
              <p className="mt-2 text-xs text-[#7F94B8]">
                {model.header.dateRange} ({model.header.timezone})
              </p>
            </div>
          </div>

          {/* Subtle 3x3 Quorum emblem */}
          <div aria-hidden="true" className="hidden grid-cols-3 gap-1.5 sm:grid">
            {Array.from({ length: 9 }).map((_, idx) => (
              <span
                key={idx}
                className="h-6 w-6 rounded-[4px] border border-[#BFD4F7]/25"
                style={{
                  backgroundColor: `rgba(79, 139, 255, ${(0.18 + (idx % 3) * 0.14).toFixed(2)})`,
                }}
              />
            ))}
          </div>
        </div>
      </header>

      {/* Section 1 — Activity Overview (Contributions vs Commits separated) */}
      <section aria-labelledby="report-sec-1" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
              SECTION 01 · ACTIVITY OVERVIEW
            </p>
            <h4 id="report-sec-1" className="mt-1 font-display text-xl font-bold text-[#F2F6FF]">
              Verified 2026 GitHub Activity
            </h4>
          </div>
          <p className="text-xs text-[#7F94B8]">
            Total contributions and total commits are displayed separately
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {model.activityOverview.cards.map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-white/[0.08] bg-[#071024]/90 p-4"
            >
              <dt className="text-[11px] font-medium text-[#8FA3C4]">{metric.label}</dt>
              <dd
                className={`mt-2 font-mono font-bold tabular-nums ${
                  metric.availability === 'unavailable'
                    ? 'text-sm text-[#7F94B8]'
                    : 'text-2xl text-[#F2F6FF]'
                }`}
              >
                {metric.formatted}
              </dd>
              {metric.availability === 'partial' ? (
                <p className="mt-1 text-[10px] text-[#7BA9FF]">partial public records</p>
              ) : null}
            </div>
          ))}
        </dl>
      </section>

      {/* Section 2 — Full 365-Day Contribution Heatmap */}
      <section
        aria-labelledby="report-sec-2"
        className="rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
              SECTION 02 · FULL CONTRIBUTION HEATMAP
            </p>
            <h4 id="report-sec-2" className="mt-1 font-display text-xl font-bold text-[#F2F6FF]">
              All 365 Days of 2026 (UTC)
            </h4>
          </div>
          <p className="min-h-[1rem] font-mono text-xs text-[#CBE0FF] tabular-nums">
            {hoveredCell ? (
              hoveredCell.isRecorded ? (
                `${formatUtcDateLabel(hoveredCell.date)} · ${hoveredCell.count} ${hoveredCell.count === 1 ? 'contribution' : 'contributions'}`
              ) : (
                `${formatUtcDateLabel(hoveredCell.date)} · Unrecorded / unavailable`
              )
            ) : model.heatmap.available ? (
              <span className="font-sans text-[#7F94B8]">
                {model.heatmap.activeDays} active days · {model.heatmap.daysRecorded}/365 recorded
              </span>
            ) : (
              <span className="font-sans text-[#7F94B8]">Unavailable</span>
            )}
          </p>
        </div>

        {!model.heatmap.available ? (
          <p className="mt-4 text-sm text-[#9FB3D4]">{model.heatmap.availabilityNote}</p>
        ) : (
          <>
            <div className="mt-5 overflow-x-auto pb-2" data-testid="report-heatmap-grid">
              <div className="min-w-[720px]">
                <div className="mb-1.5 flex pl-8" aria-hidden="true">
                  <div className="grid w-full grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px]">
                    {model.heatmap.weeks.map((_, weekIdx) => (
                      <div key={weekIdx} className="relative h-3.5 text-[10px] text-[#7F94B8]">
                        {monthByWeek.has(weekIdx) ? (
                          <span className="absolute left-0 top-0 whitespace-nowrap">
                            {monthByWeek.get(weekIdx)}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex items-stretch">
                  <div
                    className="mr-2 grid w-6 shrink-0 grid-rows-7 gap-[3px] text-[10px] text-[#7F94B8]"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 7 }, (_, row) => {
                      const match = WEEKDAY_ROWS.find((w) => w.row === row);
                      return (
                        <span key={row} className="flex items-center justify-end">
                          {match ? match.label : ''}
                        </span>
                      );
                    })}
                  </div>
                  <div
                    role="grid"
                    aria-label="Report 365-day 2026 contribution heatmap"
                    className="grid w-full grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px]"
                    onMouseLeave={() => setHoveredCell(null)}
                  >
                    {model.heatmap.weeks.map((week, weekIdx) => (
                      <div key={weekIdx} role="row" className="grid grid-rows-7 gap-[3px]">
                        {week.map((cell, weekday) =>
                          cell === null ? (
                            <span
                              key={`${weekIdx}-${weekday}`}
                              aria-hidden="true"
                              className="aspect-square w-full"
                            />
                          ) : (
                            <button
                              key={cell.date}
                              type="button"
                              role="gridcell"
                              data-recorded={cell.isRecorded ? 'true' : 'false'}
                              aria-label={
                                cell.isRecorded
                                  ? `${formatUtcDateLabel(cell.date)}: ${cell.count} contributions`
                                  : `${formatUtcDateLabel(cell.date)}: unrecorded / unavailable`
                              }
                              onMouseEnter={() => setHoveredCell(cell)}
                              onFocus={() => setHoveredCell(cell)}
                              onBlur={() => setHoveredCell(null)}
                              className={`aspect-square w-full rounded-[2px] border ${
                                cell.isRecorded
                                  ? INTENSITY_CLASSES[cell.intensity]
                                  : 'border-dashed border-[#52698E]/60 bg-[#050A16]'
                              }`}
                            />
                          ),
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7F94B8]">
              <span>
                {model.heatmap.availabilityNote ??
                  'Source: GitHub GraphQL contributionCalendar (UTC)'}
              </span>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <span
                    aria-hidden="true"
                    className="inline-block h-[10px] w-[10px] rounded-[2px] border border-dashed border-[#52698E]/70 bg-[#050A16]"
                  />
                  Unrecorded
                </span>
                <span className="ml-2">Less</span>
                {([0, 1, 2, 3, 4] as IntensityLevel[]).map((level) => (
                  <span
                    key={level}
                    aria-hidden="true"
                    className={`inline-block h-[10px] w-[10px] rounded-[2px] border ${INTENSITY_CLASSES[level]}`}
                  />
                ))}
                <span>More</span>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Section 3 — Monthly Activity Overview */}
      <section
        aria-labelledby="report-sec-3"
        className="rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
              SECTION 03 · MONTHLY ACTIVITY OVERVIEW
            </p>
            <h4 id="report-sec-3" className="mt-1 font-display text-xl font-bold text-[#F2F6FF]">
              January to December Comparison
            </h4>
          </div>
          <p className="text-xs text-[#9FB3D4] tabular-nums">
            {model.monthlyActivity.busiestMonth
              ? `Most active: ${model.monthlyActivity.busiestMonth.label} (${model.monthlyActivity.busiestMonth.count})`
              : 'Most active: Unavailable'}
            {model.monthlyActivity.leastActiveMonth
              ? ` · Least active: ${model.monthlyActivity.leastActiveMonth.label} (${model.monthlyActivity.leastActiveMonth.count})`
              : ''}
          </p>
        </div>

        {!model.monthlyActivity.available ? (
          <p className="mt-4 text-sm text-[#9FB3D4]">
            Monthly contribution breakdown unavailable for this session.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-6 gap-2 sm:grid-cols-12 sm:gap-3">
            {model.monthlyActivity.months.map((m) => {
              const heightPct =
                model.monthlyActivity.maxMonthlyCount > 0
                  ? Math.max(m.count > 0 ? 8 : 2, (m.count / model.monthlyActivity.maxMonthlyCount) * 100)
                  : 2;
              const isPeak = model.monthlyActivity.busiestMonth?.monthIndex === m.monthIndex;
              return (
                <div key={m.label} className="flex flex-col items-center">
                  <span className="mb-1.5 font-mono text-[10px] text-[#9FB3D4] tabular-nums">
                    {m.count}
                  </span>
                  <div className="flex h-28 w-full items-end rounded-md bg-white/[0.03] p-1">
                    <div
                      className={`w-full rounded-sm ${
                        isPeak
                          ? 'bg-[#4F8BFF]'
                          : m.count > 0
                            ? 'bg-[#1D5BFF]/80'
                            : 'bg-white/[0.08]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="mt-1.5 text-[11px] text-[#8FA3C4]">{m.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 4 & Section 6 side-by-side on desktop */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Section 4 — Languages */}
        <section
          aria-labelledby="report-sec-4"
          className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-7"
        >
          <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
            SECTION 04 · PROGRAMMING LANGUAGES
          </p>
          <h4 id="report-sec-4" className="mt-1 font-display text-xl font-bold text-[#F2F6FF]">
            Detected 2026 Repository Languages
          </h4>

          {model.languages.distribution.length === 0 ? (
            <p className="mt-4 text-sm text-[#9FB3D4]">
              No languages detected in public repositories created in 2026 UTC.
            </p>
          ) : (
            <>
              <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
                {model.languages.distribution.map((e, idx) => {
                  const val = model.languages.hasByteBreakdown ? e.bytes : e.repoCount;
                  const pct = langDenom > 0 ? (val / langDenom) * 100 : 0;
                  return (
                    <span
                      key={e.language}
                      style={{
                        width: `${Math.max(1, pct)}%`,
                        backgroundColor: LANG_COLORS[idx % LANG_COLORS.length],
                      }}
                    />
                  );
                })}
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {model.languages.distribution.slice(0, 6).map((e, idx) => (
                  <div
                    key={e.language}
                    className="flex items-center justify-between gap-2 text-xs text-[#DCE7FA]"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: LANG_COLORS[idx % LANG_COLORS.length] }}
                      />
                      <span className="truncate">{e.language}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[#9FB3D4] tabular-nums">
                      {model.languages.hasByteBreakdown && e.byteSharePct !== null
                        ? `${e.byteSharePct}% (${formatBytes(e.bytes)})`
                        : `${e.repoSharePct}% (${e.repoCount} repos)`}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[11px] leading-relaxed text-[#7F94B8]">
                {model.languages.disclaimer}
              </p>
            </>
          )}
        </section>

        {/* Section 6 — PR & Issue Activity */}
        <section
          aria-labelledby="report-sec-6"
          className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-5"
        >
          <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
            SECTION 06 · PULL REQUESTS &amp; ISSUES
          </p>
          <h4 id="report-sec-6" className="mt-1 font-display text-xl font-bold text-[#F2F6FF]">
            Collaboration Activity
          </h4>

          <div className="mt-5 space-y-4 text-xs">
            <div>
              <div className="flex justify-between text-[#C2D4F2] tabular-nums">
                <span>PRs Opened</span>
                <span className="font-mono">{model.collaboration.pullRequestsOpened.formatted}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-[#1D5BFF]"
                  style={{
                    width: `${
                      model.collaboration.pullRequestsOpened.value
                        ? Math.max(4, (model.collaboration.pullRequestsOpened.value / prMax) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[#C2D4F2] tabular-nums">
                <span>PRs Merged</span>
                <span className="font-mono">{model.collaboration.pullRequestsMerged.formatted}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-[#6BA4FF]"
                  style={{
                    width: `${
                      model.collaboration.pullRequestsMerged.value
                        ? Math.max(4, (model.collaboration.pullRequestsMerged.value / prMax) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="border-t border-white/[0.08] pt-3">
              <div className="flex justify-between text-[#C2D4F2] tabular-nums">
                <span>Issues Opened</span>
                <span className="font-mono">{model.collaboration.issuesOpened.formatted}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-[#1D5BFF]"
                  style={{
                    width: `${
                      model.collaboration.issuesOpened.value
                        ? Math.max(4, (model.collaboration.issuesOpened.value / issMax) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[#C2D4F2] tabular-nums">
                <span>Issues Closed</span>
                <span className="font-mono">{model.collaboration.issuesClosed.formatted}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-[#6BA4FF]"
                  style={{
                    width: `${
                      model.collaboration.issuesClosed.value
                        ? Math.max(4, (model.collaboration.issuesClosed.value / issMax) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <p className="border-t border-white/[0.08] pt-3 text-[11px] text-[#8FA3C4] tabular-nums">
              Reviews: {model.collaboration.codeReviewsSubmitted.formatted} · External PRs:{' '}
              {model.collaboration.externalPullRequestsReceived.formatted} · External issues:{' '}
              {model.collaboration.externalIssuesReceived.formatted}
            </p>
          </div>
        </section>
      </div>

      {/* Section 5 — Repository Highlights */}
      <section aria-labelledby="report-sec-5" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
              SECTION 05 · REPOSITORY HIGHLIGHTS
            </p>
            <h4 id="report-sec-5" className="mt-1 font-display text-xl font-bold text-[#F2F6FF]">
              Notable 2026 Public Repositories
            </h4>
          </div>
          <p className="text-xs text-[#7F94B8]">Stars &amp; forks reflect current snapshots</p>
        </div>

        {model.repositories.length === 0 ? (
          <p className="rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 text-sm text-[#9FB3D4]">
            No public repositories created in 2026 UTC were returned.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {model.repositories.map((repo) => (
              <article
                key={repo.id}
                className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#071024]/90 p-4"
              >
                <div>
                  <a
                    href={repo.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-display text-base font-bold text-[#F2F6FF] hover:text-[#7BA9FF]"
                  >
                    {repo.name}
                    <ExternalLink className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                  </a>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A8BAD8]">
                    {repo.description || 'No description provided on GitHub.'}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5 text-[11px] text-[#8FA3C4] tabular-nums">
                  <span>
                    {repo.primaryLanguage ?? 'Unlisted'} · Created {repo.createdAt.slice(0, 10)}
                  </span>
                  <span className="inline-flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3 w-3 text-[#7BA9FF]" aria-hidden="true" />
                      {repo.starsCurrentSnapshot ?? 'N/A'} (snapshot)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitFork className="h-3 w-3 text-[#7BA9FF]" aria-hidden="true" />
                      {repo.forksCurrentSnapshot ?? 'N/A'} (snapshot)
                    </span>
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Section 7 — Developer Identity & Achievements */}
      <section
        aria-labelledby="report-sec-7"
        className="rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6"
      >
        <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
          SECTION 07 · DEVELOPER IDENTITY &amp; ACHIEVEMENTS
        </p>
        <h4 id="report-sec-7" className="mt-1 font-display text-2xl font-bold text-[#F2F6FF]">
          {model.identityAndAchievements.personality.title}
        </h4>
        <p className="mt-1.5 text-sm text-[#BFD4F7]">
          {model.identityAndAchievements.personality.tagline}
        </p>

        {model.identityAndAchievements.achievements.length > 0 ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {model.identityAndAchievements.achievements.map((ach) => (
              <div
                key={ach.id}
                className="rounded-lg border border-white/[0.08] bg-[#040916]/80 p-3.5"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#7BA9FF]">
                  {ach.category}
                </p>
                <p className="mt-1 font-display text-sm font-bold text-[#F2F6FF]">{ach.title}</p>
                <p className="mt-1 text-[11px] text-[#9FB3D4]">{ach.evidence}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-xs text-[#8FA3C4]">
            No milestone thresholds reached yet in verified 2026 UTC records.
          </p>
        )}
      </section>

      {/* Section 8 — Deep Analytics & Data Completeness */}
      <section
        aria-labelledby="report-sec-8-analytics"
        className="rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
              SECTION 08 · DEEP ANALYTICS &amp; COMPLETENESS
            </p>
            <h4
              id="report-sec-8-analytics"
              className="mt-1 font-display text-xl font-bold text-[#F2F6FF]"
            >
              Patterns, Repository Origins &amp; Source Coverage
            </h4>
          </div>
          <p className="font-mono text-xs text-[#BFD4F7] tabular-nums">
            Coverage: {model.deepAnalytics.completeness.coveragePct}% (
            {model.deepAnalytics.completeness.availableCount} avail ·{' '}
            {model.deepAnalytics.completeness.partialCount} partial ·{' '}
            {model.deepAnalytics.completeness.unavailableCount} unavail)
          </p>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-white/[0.07] bg-[#040916]/80 p-3">
            <dt className="text-[11px] text-[#8FA3C4]">Daily Avg</dt>
            <dd className="mt-1 font-mono text-lg font-bold text-[#F2F6FF] tabular-nums">
              {model.deepAnalytics.contributionStats.dailyAverage ?? 'Unavailable'}
            </dd>
          </div>
          <div className="rounded-lg border border-white/[0.07] bg-[#040916]/80 p-3">
            <dt className="text-[11px] text-[#8FA3C4]">Weekly Avg</dt>
            <dd className="mt-1 font-mono text-lg font-bold text-[#F2F6FF] tabular-nums">
              {model.deepAnalytics.contributionStats.weeklyAverage ?? 'Unavailable'}
            </dd>
          </div>
          <div className="rounded-lg border border-white/[0.07] bg-[#040916]/80 p-3">
            <dt className="text-[11px] text-[#8FA3C4]">Active-Day Rate</dt>
            <dd className="mt-1 font-mono text-lg font-bold text-[#F2F6FF] tabular-nums">
              {model.deepAnalytics.patterns.consistencyScorePct !== null
                ? `${model.deepAnalytics.patterns.consistencyScorePct}%`
                : 'N/A'}
            </dd>
          </div>
          <div className="rounded-lg border border-white/[0.07] bg-[#040916]/80 p-3">
            <dt className="text-[11px] text-[#8FA3C4]">Repo Split</dt>
            <dd className="mt-1 font-mono text-sm font-bold text-[#F2F6FF] tabular-nums">
              {model.deepAnalytics.repositoryIntelligence.createdIn2026.length} new /{' '}
              {model.deepAnalytics.repositoryIntelligence.olderContributedIn2026.length} older
            </dd>
          </div>
        </dl>

        <p className="mt-3 text-[11px] leading-relaxed text-[#7F94B8]">
          {model.deepAnalytics.patterns.disclaimer}
        </p>
      </section>

      {/* Optional Section 9 — AI Developer Story & Yearbook */}
      {includeAiStory ? (
        <section
          aria-labelledby="report-sec-9-story"
          data-testid="report-preview-ai-story"
          className="rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
                SECTION 09 · AI DEVELOPER STORY &amp; YEARBOOK
              </p>
              <h4
                id="report-sec-9-story"
                className="mt-1 font-display text-xl font-bold text-[#F2F6FF]"
              >
                Your 2026 Narrative in Code
              </h4>
            </div>
            <p className="font-mono text-[11px] text-[#7F94B8]">
              Local deterministic engine · No paid AI API
            </p>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#BFD4F7] sm:text-sm">
            {model.developerStory.introduction}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {model.developerStory.chapters.slice(0, 4).map((ch) => (
              <div
                key={ch.id}
                className="min-w-0 rounded-lg border border-white/[0.07] bg-[#040916]/80 p-3.5"
              >
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#7BA9FF]">
                  CH {String(ch.chapterNumber).padStart(2, '0')} · {ch.label}
                </p>
                <p className="mt-1 font-display text-sm font-bold text-[#F2F6FF]">{ch.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#A8BAD8]">{ch.narrative}</p>
              </div>
            ))}
          </div>

          {model.developerStory.evolution.traits.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-[#BFD4F7]">
              <span className="font-mono uppercase tracking-wider text-[#7BA9FF]">
                Verified Traits:
              </span>
              {model.developerStory.evolution.traits.map((t) => (
                <span
                  key={t.id}
                  className="rounded border border-[#4F8BFF]/35 bg-[#091836] px-2 py-0.5 text-[#E8F0FF]"
                >
                  {t.title}
                </span>
              ))}
            </div>
          ) : null}

          <p className="mt-4 border-t border-white/[0.08] pt-3 text-[11px] text-[#7F94B8]">
            {model.developerStory.disclosure}
          </p>
        </section>
      ) : null}

      {/* Final Section — Final Rewind / Final Summary */}
      <section
        aria-labelledby="report-sec-final"
        className="rounded-xl border border-[#4F8BFF]/40 bg-gradient-to-br from-[#06122C] via-[#071024] to-[#03060E] p-6 sm:p-8 lg:p-10"
      >
        <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
          {includeAiStory ? 'SECTION 10 · FINAL REWIND' : 'SECTION 09 · FINAL SUMMARY'}
        </p>
        <h4
          id="report-sec-final"
          className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#F2F6FF] sm:text-4xl"
        >
          {includeAiStory ? model.developerStory.finalReveal.heading : model.finalSummary.heading}
        </h4>

        <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {(includeAiStory
            ? [
                {
                  label: 'Total Contributions',
                  value: model.developerStory.finalReveal.totalContributions,
                },
                { label: 'Total Commits', value: model.developerStory.finalReveal.totalCommits },
                { label: 'Top Language', value: model.developerStory.finalReveal.topLanguage },
                {
                  label: 'Most Active Repo',
                  value: model.developerStory.finalReveal.mostActiveRepository,
                },
                {
                  label: 'Biggest Milestone',
                  value: model.developerStory.finalReveal.biggestMilestone,
                },
                {
                  label: 'Developer Identity',
                  value: model.developerStory.finalReveal.developerIdentity,
                },
              ]
            : [
                {
                  label: 'Total Contributions',
                  value: model.finalSummary.totalContributionsText,
                },
                { label: 'Total Commits', value: model.finalSummary.totalCommitsText },
                { label: 'Top Language', value: model.finalSummary.topLanguageText },
                { label: 'Most Active Month', value: model.finalSummary.mostActiveMonthText },
                { label: 'Repos Created', value: model.finalSummary.repositoryCountText },
                { label: 'Developer Identity', value: model.finalSummary.developerIdentityText },
              ]
          ).map((stat) => (
            <div key={stat.label} className="min-w-0 border-t border-white/[0.12] pt-3">
              <dt className="text-[11px] text-[#8FA3C4]">{stat.label}</dt>
              <dd className="mt-1 break-words font-display text-lg font-bold text-[#F2F6FF] sm:text-xl">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-[#C2D4F2] sm:text-base">
          {includeAiStory
            ? model.developerStory.finalReveal.closingLine
            : model.finalSummary.closingStatement}
        </p>
      </section>
    </div>
  );
});
