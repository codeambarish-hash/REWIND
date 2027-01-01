import { memo } from 'react';
import type { DeepAnalyticsReport } from '../../utils/deepAnalytics';

interface AnalyticsKpiGridProps {
  analytics: DeepAnalyticsReport;
}

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

interface KpiCardData {
  id: string;
  label: string;
  value: string;
  sublabel: string;
  unavailable: boolean;
}

export const AnalyticsKpiGrid = memo(function AnalyticsKpiGrid({
  analytics,
}: AnalyticsKpiGridProps) {
  const s = analytics.contributionStats;

  const cards: KpiCardData[] = [
    {
      id: 'total-contributions',
      label: 'Total Contributions',
      value: s.totalContributions !== null ? NUMBER_FORMATTER.format(s.totalContributions) : 'Unavailable',
      sublabel: s.hasCalendarData
        ? `${s.recordedDays} recorded UTC days`
        : 'Calendar API unavailable',
      unavailable: s.totalContributions === null,
    },
    {
      id: 'daily-avg',
      label: 'Daily Average',
      value: s.dailyAverage !== null ? `${s.dailyAverage}` : 'Unavailable',
      sublabel: 'Per recorded UTC day',
      unavailable: s.dailyAverage === null,
    },
    {
      id: 'weekly-avg',
      label: 'Weekly Average',
      value: s.weeklyAverage !== null ? `${s.weeklyAverage}` : 'Unavailable',
      sublabel: 'Per week with recorded data',
      unavailable: s.weeklyAverage === null,
    },
    {
      id: 'monthly-avg',
      label: 'Monthly Average',
      value: s.monthlyAverage !== null ? `${s.monthlyAverage}` : 'Unavailable',
      sublabel: 'Per month with recorded data',
      unavailable: s.monthlyAverage === null,
    },
    {
      id: 'active-days',
      label: 'Active Days',
      value: s.activeDays !== null ? NUMBER_FORMATTER.format(s.activeDays) : 'Unavailable',
      sublabel: s.hasCalendarData
        ? `Out of ${s.recordedDays} recorded days`
        : 'Calendar API unavailable',
      unavailable: s.activeDays === null,
    },
    {
      id: 'most-active-day',
      label: 'Most Active Day',
      value: s.mostActiveDay ? NUMBER_FORMATTER.format(s.mostActiveDay.count) : s.hasCalendarData ? 'None (0)' : 'Unavailable',
      sublabel: s.mostActiveDay ? s.mostActiveDay.date : s.hasCalendarData ? 'No active days in range' : 'Calendar unavailable',
      unavailable: !s.hasCalendarData,
    },
    {
      id: 'most-active-week',
      label: 'Most Active Week',
      value: s.mostActiveWeek ? NUMBER_FORMATTER.format(s.mostActiveWeek.total) : s.hasCalendarData ? 'None (0)' : 'Unavailable',
      sublabel: s.mostActiveWeek
        ? `${s.mostActiveWeek.label} (${s.mostActiveWeek.activeDays}d)`
        : s.hasCalendarData
          ? 'No active weeks in range'
          : 'Calendar unavailable',
      unavailable: !s.hasCalendarData,
    },
    {
      id: 'most-active-month',
      label: 'Most Active Month',
      value: s.mostActiveMonth ? s.mostActiveMonth.label : s.hasCalendarData ? 'None (0)' : 'Unavailable',
      sublabel: s.mostActiveMonth
        ? `${NUMBER_FORMATTER.format(s.mostActiveMonth.count)} contributions`
        : s.hasCalendarData
          ? 'No active months in range'
          : 'Calendar unavailable',
      unavailable: !s.hasCalendarData,
    },
    {
      id: 'longest-streak',
      label: 'Longest Streak',
      value: s.longestStreak ? `${s.longestStreak.days} ${s.longestStreak.days === 1 ? 'day' : 'days'}` : 'Unavailable',
      sublabel:
        s.longestStreak && s.longestStreak.days > 0
          ? `${s.longestStreak.startDate} – ${s.longestStreak.endDate}`
          : s.hasCalendarData
            ? 'No consecutive active days'
            : 'Requires recorded UTC days',
      unavailable: !s.longestStreak,
    },
    {
      id: 'trailing-streak',
      label: 'Trailing-Year Streak',
      value: s.trailingYearStreak
        ? `${s.trailingYearStreak.days} ${s.trailingYearStreak.days === 1 ? 'day' : 'days'}`
        : 'Unavailable',
      sublabel: s.trailingYearStreak
        ? `As of ${s.trailingYearStreak.asOfDate} UTC`
        : 'Requires recorded UTC days',
      unavailable: !s.trailingYearStreak,
    },
  ];

  return (
    <dl
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
      data-testid="analytics-kpi-grid"
    >
      {cards.map((card) => (
        <div
          key={card.id}
          data-testid={`kpi-${card.id}`}
          className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-4 transition-colors hover:border-[#4F8BFF]/35"
        >
          <dt className="text-[11px] font-medium text-[#8FA3C4]">{card.label}</dt>
          <dd
            className={`mt-2 break-words font-mono font-bold tabular-nums ${
              card.unavailable ? 'text-sm text-[#7F94B8]' : 'text-xl text-[#F2F6FF] sm:text-2xl'
            }`}
          >
            {card.value}
          </dd>
          <p className="mt-1.5 text-[11px] leading-snug text-[#7F94B8] tabular-nums">
            {card.sublabel}
          </p>
        </div>
      ))}
    </dl>
  );
});
