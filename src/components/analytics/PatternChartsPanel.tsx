import { memo, useState } from 'react';
import { Info } from 'lucide-react';
import type {
  DeepAnalyticsReport,
  MonthlyConsistencyBucket,
  WeekActivityBucket,
} from '../../utils/deepAnalytics';

interface PatternChartsPanelProps {
  analytics: DeepAnalyticsReport;
}

export const PatternChartsPanel = memo(function PatternChartsPanel({
  analytics,
}: PatternChartsPanelProps) {
  const { patterns, contributionStats } = analytics;
  const [hoveredWeek, setHoveredWeek] = useState<WeekActivityBucket | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<MonthlyConsistencyBucket | null>(null);

  const maxMonthlyCount = patterns.monthlyConsistency.reduce(
    (max, m) => Math.max(max, m.count),
    0,
  );
  const maxDistDays = patterns.distributionBuckets.reduce(
    (max, b) => Math.max(max, b.days),
    0,
  );
  const wd = patterns.weekdayVsWeekend;
  const weekdayWidth = wd.weekdaySharePct ?? 0;
  const weekendWidth = wd.weekendSharePct ?? 0;

  return (
    <div className="space-y-6">
      {/* Interactive Weekly Activity Bar Chart */}
      <section
        aria-labelledby="weekly-activity-heading"
        className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
              Weekly Contribution Velocity
            </p>
            <h3
              id="weekly-activity-heading"
              className="mt-1 font-display text-xl font-bold text-[#F2F6FF]"
            >
              Week-by-Week 2026 Breakdown
            </h3>
          </div>
          <p
            className="min-h-[1.25rem] font-mono text-xs text-[#CBE0FF] tabular-nums"
            data-testid="weekly-chart-tooltip"
          >
            {hoveredWeek ? (
              `${hoveredWeek.label} · ${hoveredWeek.total} contributions · ${hoveredWeek.activeDays}/${hoveredWeek.recordedDays} active days`
            ) : contributionStats.hasCalendarData ? (
              <span className="font-sans text-[#7F94B8]">
                Hover or focus any week bar to inspect
              </span>
            ) : (
              <span className="font-sans text-[#7F94B8]">Unavailable</span>
            )}
          </p>
        </div>

        {!contributionStats.hasCalendarData ? (
          <p className="mt-4 text-sm text-[#9FB3D4]">
            Weekly chart is unavailable because GitHub GraphQL contribution calendar days were not returned for this range.
          </p>
        ) : (
          <div className="mt-6 overflow-x-auto pb-2">
            <div
              className="flex h-36 min-w-[540px] items-end gap-[3px]"
              role="group"
              aria-label="Weekly 2026 contribution bar chart"
              onMouseLeave={() => setHoveredWeek(null)}
            >
              {patterns.weeklyBuckets.map((week) => {
                const isUnrecordedWeek = week.recordedDays === 0;
                const heightPct =
                  !isUnrecordedWeek && patterns.maxWeeklyTotal > 0
                    ? Math.max(week.total > 0 ? 10 : 3, (week.total / patterns.maxWeeklyTotal) * 100)
                    : 3;
                const isPeak =
                  contributionStats.mostActiveWeek?.weekIndex === week.weekIndex && week.total > 0;
                const isFocused = hoveredWeek?.weekIndex === week.weekIndex;
                return (
                  <button
                    key={week.weekIndex}
                    type="button"
                    data-testid={`week-bar-${week.weekIndex}`}
                    aria-label={`${week.label}: ${week.total} contributions across ${week.activeDays} active days`}
                    onMouseEnter={() => setHoveredWeek(week)}
                    onFocus={() => setHoveredWeek(week)}
                    onBlur={() => setHoveredWeek(null)}
                    className="group flex h-full flex-1 cursor-pointer items-end focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-[#CBE0FF]"
                  >
                    <span
                      className={`block w-full rounded-t-[2px] transition-colors ${
                        isUnrecordedWeek
                          ? 'border border-dashed border-[#52698E]/50 bg-transparent'
                          : isPeak
                            ? 'bg-[#6BA4FF]'
                            : isFocused
                              ? 'bg-[#4F8BFF]'
                              : week.total > 0
                                ? 'bg-[#1D5BFF]/80 group-hover:bg-[#4F8BFF]'
                                : 'bg-white/[0.08]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-[#7F94B8]">
              <span>{patterns.weeklyBuckets[0]?.startDate ?? analytics.dateRange.startDate}</span>
              <span>Peak week: {contributionStats.mostActiveWeek ? `${contributionStats.mostActiveWeek.total} (${contributionStats.mostActiveWeek.label})` : 'None'}</span>
              <span>{patterns.weeklyBuckets[patterns.weeklyBuckets.length - 1]?.endDate ?? analytics.dateRange.endDate}</span>
            </div>
          </div>
        )}
      </section>

      {/* Monthly Consistency & Active-Day Ratio */}
      <section
        aria-labelledby="monthly-consistency-heading"
        className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
              Monthly Consistency
            </p>
            <h3
              id="monthly-consistency-heading"
              className="mt-1 font-display text-xl font-bold text-[#F2F6FF]"
            >
              Volume &amp; Active-Day Rate by Month
            </h3>
          </div>
          <p
            className="min-h-[1.25rem] font-mono text-xs text-[#CBE0FF] tabular-nums"
            data-testid="monthly-chart-tooltip"
          >
            {hoveredMonth ? (
              `${hoveredMonth.label} 2026 · ${hoveredMonth.count} contributions · ${hoveredMonth.activeDays}/${hoveredMonth.recordedDays} active days (${hoveredMonth.activeRatioPct ?? 0}%)`
            ) : (
              <span className="font-sans text-[#7F94B8]">
                Hover or focus a month column to inspect
              </span>
            )}
          </p>
        </div>

        {!contributionStats.hasCalendarData ? (
          <p className="mt-4 text-sm text-[#9FB3D4]">Monthly consistency breakdown is unavailable.</p>
        ) : (
          <div
            className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12 lg:gap-2.5"
            onMouseLeave={() => setHoveredMonth(null)}
          >
            {patterns.monthlyConsistency.map((m) => {
              const hasRecorded = m.recordedDays > 0;
              const heightPct =
                hasRecorded && maxMonthlyCount > 0
                  ? Math.max(m.count > 0 ? 10 : 3, (m.count / maxMonthlyCount) * 100)
                  : 2;
              const isPeak =
                contributionStats.mostActiveMonth?.monthIndex === m.monthIndex && m.count > 0;
              return (
                <button
                  key={m.label}
                  type="button"
                  onMouseEnter={() => setHoveredMonth(m)}
                  onFocus={() => setHoveredMonth(m)}
                  onBlur={() => setHoveredMonth(null)}
                  className="flex min-w-0 cursor-pointer flex-col items-center rounded-md p-1 transition-colors hover:bg-white/[0.04] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#CBE0FF]"
                >
                  <span className="mb-1.5 font-mono text-[10px] text-[#9FB3D4] tabular-nums">
                    {hasRecorded ? m.count : '—'}
                  </span>
                  <div className="flex h-24 w-full items-end rounded bg-white/[0.03] p-1">
                    <span
                      className={`block w-full rounded-sm ${
                        !hasRecorded
                          ? 'border border-dashed border-[#52698E]/40 bg-transparent'
                          : isPeak
                            ? 'bg-[#6BA4FF]'
                            : m.count > 0
                              ? 'bg-[#1D5BFF]/85'
                              : 'bg-white/[0.08]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="mt-1.5 text-[11px] font-medium text-[#BFD4F7]">{m.label}</span>
                  <span className="font-mono text-[10px] text-[#7F94B8] tabular-nums">
                    {m.activeRatioPct !== null ? `${m.activeRatioPct}%` : '—'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Pattern Summary Row: Weekday vs Weekend | Distribution | Consistency Score & Runs */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Weekday vs Weekend */}
        <section className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-4">
          <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
            Weekly Cadence
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
            Weekday vs Weekend
          </h3>

          {!contributionStats.hasCalendarData ? (
            <p className="mt-4 text-xs text-[#9FB3D4]">Unavailable without calendar records.</p>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <span
                  style={{ width: `${weekdayWidth}%` }}
                  className="bg-[#1D5BFF]"
                  aria-label={`Weekday share ${weekdayWidth}%`}
                />
                <span
                  style={{ width: `${weekendWidth}%` }}
                  className="bg-[#7BA9FF]"
                  aria-label={`Weekend share ${weekendWidth}%`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="min-w-0 rounded-lg border border-white/[0.07] bg-[#040916]/80 p-3">
                  <p className="text-[11px] text-[#8FA3C4]">Weekdays (Mon–Fri)</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#F2F6FF] tabular-nums">
                    {wd.weekdaySharePct !== null ? `${wd.weekdaySharePct}%` : '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#7F94B8] tabular-nums">
                    {wd.weekdayTotal} total · {wd.weekdayAvg ?? '—'}/day
                  </p>
                </div>
                <div className="min-w-0 rounded-lg border border-white/[0.07] bg-[#040916]/80 p-3">
                  <p className="text-[11px] text-[#8FA3C4]">Weekends (Sat–Sun)</p>
                  <p className="mt-1 font-mono text-lg font-bold text-[#F2F6FF] tabular-nums">
                    {wd.weekendSharePct !== null ? `${wd.weekendSharePct}%` : '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#7F94B8] tabular-nums">
                    {wd.weekendTotal} total · {wd.weekendAvg ?? '—'}/day
                  </p>
                </div>
              </div>

              {patterns.mostConsistentWeekday ? (
                <p className="text-xs text-[#A8BAD8] tabular-nums">
                  Most consistent weekday:{' '}
                  <span className="font-semibold text-[#F2F6FF]">
                    {patterns.mostConsistentWeekday.label}
                  </span>{' '}
                  ({patterns.mostConsistentWeekday.activeRatePct}% active)
                </p>
              ) : null}
            </div>
          )}
        </section>

        {/* Daily Distribution Buckets */}
        <section className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-4">
          <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
            Daily Distribution
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
            Contributions per Day
          </h3>

          {!contributionStats.hasCalendarData ? (
            <p className="mt-4 text-xs text-[#9FB3D4]">Unavailable without calendar records.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {patterns.distributionBuckets.map((bucket) => {
                const widthPct = maxDistDays > 0 ? (bucket.days / maxDistDays) * 100 : 0;
                return (
                  <div key={bucket.label} className="space-y-1">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="font-mono text-[#C2D4F2]">{bucket.label} / day</span>
                      <span className="font-mono text-[#9FB3D4]">
                        {bucket.days} {bucket.days === 1 ? 'day' : 'days'}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full ${
                          bucket.min === 0 ? 'bg-[#364E78]' : 'bg-[#4F8BFF]'
                        }`}
                        style={{ width: `${bucket.days > 0 ? Math.max(4, widthPct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Consistency Score + High/Low/Inactive Runs */}
        <section className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-4">
          <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
            Consistency &amp; Pauses
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
            Active-Day Rate
          </h3>

          <div className="mt-4">
            <p
              className={`font-mono font-bold tabular-nums ${
                patterns.consistencyScorePct !== null
                  ? 'text-3xl text-[#F2F6FF]'
                  : 'text-sm text-[#7F94B8]'
              }`}
              data-testid="consistency-score-value"
            >
              {patterns.consistencyScorePct !== null
                ? `${patterns.consistencyScorePct}%`
                : 'Insufficient data'}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#8FA3C4]">
              {patterns.consistencyFormulaNote}
            </p>
          </div>

          <div className="mt-4 space-y-2 border-t border-white/[0.08] pt-3 text-xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[#8FA3C4]">Longest inactive run</span>
              <span className="font-mono text-[#F2F6FF] tabular-nums">
                {patterns.longestInactivePeriod
                  ? `${patterns.longestInactivePeriod.days}d (${patterns.longestInactivePeriod.startDate.slice(5)}–${patterns.longestInactivePeriod.endDate.slice(5)})`
                  : contributionStats.hasCalendarData
                    ? '0 days'
                    : 'Unavailable'}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[#8FA3C4]">Top high-activity run</span>
              <span className="font-mono text-[#F2F6FF] tabular-nums">
                {patterns.highActivityPeriods[0]
                  ? `${patterns.highActivityPeriods[0].days}d · ${patterns.highActivityPeriods[0].total} total`
                  : contributionStats.hasCalendarData
                    ? 'None (2+ days)'
                    : 'Unavailable'}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[#8FA3C4]">Low-activity runs (3d+)</span>
              <span className="font-mono text-[#F2F6FF] tabular-nums">
                {contributionStats.hasCalendarData
                  ? `${patterns.lowActivityPeriods.length}`
                  : 'Unavailable'}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Explicit non-coding-hours disclaimer */}
      <p className="flex items-start gap-2 rounded-lg border border-white/[0.07] bg-[#040814]/80 px-4 py-3 text-xs leading-relaxed text-[#8FA3C4]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7BA9FF]" aria-hidden="true" />
        <span>{patterns.disclaimer}</span>
      </p>
    </div>
  );
});
