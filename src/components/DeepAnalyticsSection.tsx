import { memo, useMemo, useState } from 'react';
import { ArrowDown, Calendar, RotateCcw } from 'lucide-react';
import type { GitHubActivityReport } from '../../server/githubTypes';
import {
  buildDeepAnalytics,
  clampDateRange2026,
  type DateRangeFilter2026,
} from '../utils/deepAnalytics';
import { ContributionHeatmap } from './ContributionHeatmap';
import { AnalyticsKpiGrid } from './analytics/AnalyticsKpiGrid';
import { CollaborationAndGrowthPanel } from './analytics/CollaborationAndGrowthPanel';
import { PatternChartsPanel } from './analytics/PatternChartsPanel';
import { RepositoryIntelligencePanel } from './analytics/RepositoryIntelligencePanel';

interface DeepAnalyticsSectionProps {
  report: GitHubActivityReport | null;
  connected: boolean;
  onJumpToConnect: () => void;
}

const FULL_2026: DateRangeFilter2026 = {
  startDate: '2026-01-01',
  endDate: '2026-12-31',
};

const PRESETS: Array<{ id: string; label: string; range: DateRangeFilter2026 }> = [
  { id: 'full', label: 'Full 2026', range: FULL_2026 },
  { id: 'q1', label: 'Q1', range: { startDate: '2026-01-01', endDate: '2026-03-31' } },
  { id: 'q2', label: 'Q2', range: { startDate: '2026-04-01', endDate: '2026-06-30' } },
  { id: 'q3', label: 'Q3', range: { startDate: '2026-07-01', endDate: '2026-09-30' } },
  { id: 'q4', label: 'Q4', range: { startDate: '2026-10-01', endDate: '2026-12-31' } },
];

function getMonthDateRange(monthIndex: number): DateRangeFilter2026 {
  const month = String(monthIndex + 1).padStart(2, '0');
  const lastDay = new Date(Date.UTC(2026, monthIndex + 1, 0)).getUTCDate();
  return {
    startDate: `2026-${month}-01`,
    endDate: `2026-${month}-${String(lastDay).padStart(2, '0')}`,
  };
}

export const DeepAnalyticsSection = memo(function DeepAnalyticsSection({
  report,
  connected,
  onJumpToConnect,
}: DeepAnalyticsSectionProps) {
  const [dateFilter, setDateFilter] = useState<DateRangeFilter2026>(FULL_2026);

  const fullYearAnalytics = useMemo(
    () => (report ? buildDeepAnalytics(report, FULL_2026) : null),
    [report],
  );

  const analytics = useMemo(() => {
    if (!report) return null;
    if (
      dateFilter.startDate === FULL_2026.startDate &&
      dateFilter.endDate === FULL_2026.endDate
    ) {
      return fullYearAnalytics;
    }
    return buildDeepAnalytics(report, dateFilter);
  }, [dateFilter, fullYearAnalytics, report]);

  const peakMonthPreset = useMemo(() => {
    const peak = fullYearAnalytics?.contributionStats.mostActiveMonth;
    if (!peak) return null;
    return {
      label: `Peak (${peak.label})`,
      range: getMonthDateRange(peak.monthIndex),
    };
  }, [fullYearAnalytics]);

  const handleStartChange = (value: string) => {
    setDateFilter((prev) => clampDateRange2026({ startDate: value, endDate: prev.endDate }));
  };

  const handleEndChange = (value: string) => {
    setDateFilter((prev) => clampDateRange2026({ startDate: prev.startDate, endDate: value }));
  };

  const isPresetActive = (range: DateRangeFilter2026) =>
    dateFilter.startDate === range.startDate && dateFilter.endDate === range.endDate;

  return (
    <section
      id="deep-analytics"
      aria-labelledby="deep-analytics-heading"
      className="quorum-deferred-section relative z-10 scroll-mt-16 border-t border-white/[0.08] bg-[#03060E]"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 lg:px-12 lg:py-28">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="min-w-0 lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
              Advanced Intelligence &amp; Deep Analytics
            </p>
            <h2
              id="deep-analytics-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] sm:text-4xl lg:text-[2.75rem]"
              style={{ textWrap: 'balance', lineHeight: 1.08 }}
            >
              Inside your 2026 patterns
            </h2>
          </div>

          <div className="min-w-0 lg:col-span-5 lg:pb-1">
            <p className="max-w-xl text-sm leading-relaxed text-[#9BB0D1] sm:text-base">
              Inspect contribution averages, weekly velocity, consistency rates, repository origins,
              collaboration reach, and transparent source coverage strictly inside 2026 UTC.
            </p>
          </div>
        </div>

        {!report || !analytics ? (
          <div
            className="quorum-glass-panel mt-12 rounded-xl p-8 sm:p-10"
            data-testid="deep-analytics-empty"
          >
            <p className="font-mono text-xs text-[#7BA9FF]">
              {connected ? 'Awaiting 2026 activity collection' : 'GitHub connection required'}
            </p>
            <h3 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#F2F6FF]">
              Deep analytics unlock with verified 2026 data
            </h3>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A8BAD8]">
              {connected
                ? 'Run 2026 activity collection in the Data Scope section below to inspect averages, streaks, weekly velocity, repository intelligence, and source coverage.'
                : 'Connect GitHub via read-only OAuth in the Data Scope section below. No mock charts, fabricated scores, or placeholder statistics are ever shown.'}
            </p>
            <button
              type="button"
              onClick={onJumpToConnect}
              className="quorum-cta mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-6 py-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              {connected ? 'Go to Data Collection' : 'Connect GitHub'}
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="mt-10 space-y-8">
            {/* Interactive UTC 2026 Date Filter Bar */}
            <div className="quorum-glass-panel rounded-xl p-4 sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="2026 date range presets">
                  {PRESETS.map((preset) => {
                    const active = isPresetActive(preset.range);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`filter-preset-${preset.id}`}
                        onClick={() => setDateFilter(preset.range)}
                        className={`min-h-[36px] cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                          active
                            ? 'bg-[#1D5BFF] text-white'
                            : 'border border-white/[0.12] bg-[#081226] text-[#C2D4F2] hover:border-[#4F8BFF]/55 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                  {peakMonthPreset ? (
                    <button
                      type="button"
                      aria-pressed={isPresetActive(peakMonthPreset.range)}
                      data-testid="filter-preset-peak"
                      onClick={() => setDateFilter(peakMonthPreset.range)}
                      className={`min-h-[36px] cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                        isPresetActive(peakMonthPreset.range)
                          ? 'bg-[#1D5BFF] text-white'
                          : 'border border-white/[0.12] bg-[#081226] text-[#C2D4F2] hover:border-[#4F8BFF]/55 hover:text-white'
                      }`}
                    >
                      {peakMonthPreset.label}
                    </button>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9FB3D4]">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#7BA9FF]" aria-hidden="true" />
                  <label className="sr-only" htmlFor="analytics-start-date">
                    Start date (2026 UTC)
                  </label>
                  <input
                    id="analytics-start-date"
                    type="date"
                    min="2026-01-01"
                    max="2026-12-31"
                    value={dateFilter.startDate}
                    onChange={(e) => handleStartChange(e.target.value)}
                    className="min-h-[36px] rounded-md border border-white/[0.14] bg-[#081226] px-2.5 py-1 font-mono text-xs text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4F8BFF]"
                  />
                  <span aria-hidden="true">to</span>
                  <label className="sr-only" htmlFor="analytics-end-date">
                    End date (2026 UTC)
                  </label>
                  <input
                    id="analytics-end-date"
                    type="date"
                    min="2026-01-01"
                    max="2026-12-31"
                    value={dateFilter.endDate}
                    onChange={(e) => handleEndChange(e.target.value)}
                    className="min-h-[36px] rounded-md border border-white/[0.14] bg-[#081226] px-2.5 py-1 font-mono text-xs text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4F8BFF]"
                  />
                  {analytics.isFiltered ? (
                    <button
                      type="button"
                      onClick={() => setDateFilter(FULL_2026)}
                      data-testid="filter-reset"
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-md border border-white/[0.14] bg-transparent px-2.5 py-1 text-xs font-medium text-[#BFD4F7] hover:bg-white/[0.06] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4F8BFF]"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Reset
                    </button>
                  ) : null}
                </div>
              </div>

              {analytics.isFiltered ? (
                <p className="mt-3 font-mono text-[11px] text-[#7BA9FF]" data-testid="active-filter-caption">
                  Showing contribution metrics &amp; patterns for {analytics.dateRange.startDate} through {analytics.dateRange.endDate} (UTC). Repository and collaboration tables reflect full 2026 UTC totals.
                </p>
              ) : null}
            </div>

            {/* 10 Contribution KPIs */}
            <AnalyticsKpiGrid analytics={analytics} />

            {/* Reused Full-Year Contribution Heatmap */}
            <div className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 px-5 pb-6 pt-1 sm:px-6">
              <ContributionHeatmap
                days={report.ownerContributions.calendarDays}
                totalMetric={report.ownerContributions.calendarTotalContributions}
              />
              {analytics.isFiltered ? (
                <p className="mt-2 text-[11px] text-[#7F94B8]">
                  Calendar matrix displays the complete 2026 UTC year; date filter applies to KPIs, weekly velocity, monthly consistency, and pattern cards.
                </p>
              ) : null}
            </div>

            {/* Weekly, Monthly, Weekday/Weekend, Distribution, Consistency */}
            <PatternChartsPanel analytics={analytics} />

            {/* Repository Intelligence */}
            <RepositoryIntelligencePanel analytics={analytics} />

            {/* Collaboration, Growth Insights & Data Completeness */}
            <CollaborationAndGrowthPanel analytics={analytics} />
          </div>
        )}
      </div>
    </section>
  );
});
