import type { ContributionCalendarDay, ContributionLevel } from '../../server/githubTypes';

export type IntensityLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  date: string;
  count: number;
  weekday: number;
  level: ContributionLevel | null;
  intensity: IntensityLevel;
  /** True when the day was explicitly returned by GitHub's contributionCalendar; false when missing/unavailable. */
  isRecorded: boolean;
}

export interface MonthLabel {
  label: string;
  weekIndex: number;
}

export interface HeatmapGrid2026 {
  /** Columns of 7 rows (Sun=0 .. Sat=6); null indicates padding outside 2026 UTC. */
  weeks: Array<Array<HeatmapCell | null>>;
  monthLabels: MonthLabel[];
  totalContributions: number;
  activeDays: number;
  daysRecorded: number;
  maxDailyCount: number;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const LEVEL_TO_INTENSITY: Record<ContributionLevel, IntensityLevel> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const YEAR_START_MS = Date.UTC(2026, 0, 1);
const YEAR_END_MS = Date.UTC(2026, 11, 31);
const MS_PER_DAY = 86_400_000;

export function resolveIntensity(
  count: number,
  level: ContributionLevel | null | undefined,
  maxDailyCount: number,
): IntensityLevel {
  if (level && level in LEVEL_TO_INTENSITY) {
    return LEVEL_TO_INTENSITY[level];
  }
  if (count <= 0 || maxDailyCount <= 0) return 0;
  const ratio = count / maxDailyCount;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

/**
 * Builds an exact Sun-Sat 2026 UTC week-column matrix strictly from validated 2026 days.
 * Out-of-year padding slots are represented as null.
 */
export function buildHeatmapWeeks2026(days: ContributionCalendarDay[]): HeatmapGrid2026 {
  const byDate = new Map<string, ContributionCalendarDay>();
  let maxDailyCount = 0;
  let totalContributions = 0;
  let activeDays = 0;

  for (const day of days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date) || !day.date.startsWith('2026-')) {
      continue;
    }
    const safeCount = Math.max(0, Math.floor(day.count));
    byDate.set(day.date, { ...day, count: safeCount });
  }

  for (const day of byDate.values()) {
    totalContributions += day.count;
    if (day.count > 0) activeDays += 1;
    if (day.count > maxDailyCount) maxDailyCount = day.count;
  }

  const startDate = new Date(YEAR_START_MS);
  const startWeekday = startDate.getUTCDay(); // 2026-01-01 is Thursday (4)
  const gridStartMs = YEAR_START_MS - startWeekday * MS_PER_DAY;

  const endDate = new Date(YEAR_END_MS);
  const endWeekday = endDate.getUTCDay(); // 2026-12-31 is Thursday (4)
  const gridEndMs = YEAR_END_MS + (6 - endWeekday) * MS_PER_DAY;

  const weeks: Array<Array<HeatmapCell | null>> = [];
  const monthLabels: MonthLabel[] = [];
  let lastMonthSeen = -1;

  for (let cursorMs = gridStartMs; cursorMs <= gridEndMs; cursorMs += 7 * MS_PER_DAY) {
    const weekIndex = weeks.length;
    const column: Array<HeatmapCell | null> = [];

    for (let weekday = 0; weekday < 7; weekday += 1) {
      const cellMs = cursorMs + weekday * MS_PER_DAY;
      if (cellMs < YEAR_START_MS || cellMs > YEAR_END_MS) {
        column.push(null);
        continue;
      }

      const d = new Date(cellMs);
      const dateKey = d.toISOString().slice(0, 10);
      const month = d.getUTCMonth();
      if (month !== lastMonthSeen && d.getUTCDate() <= 7) {
        monthLabels.push({ label: MONTH_SHORT[month], weekIndex });
        lastMonthSeen = month;
      }

      const record = byDate.get(dateKey);
      if (!record) {
        column.push({
          date: dateKey,
          count: 0,
          weekday,
          level: 'NONE',
          intensity: 0,
          isRecorded: false,
        });
      } else {
        column.push({
          date: dateKey,
          count: record.count,
          weekday,
          level: record.level ?? null,
          intensity: resolveIntensity(record.count, record.level, maxDailyCount),
          isRecorded: true,
        });
      }
    }

    weeks.push(column);
  }

  return {
    weeks,
    monthLabels,
    totalContributions,
    activeDays,
    daysRecorded: byDate.size,
    maxDailyCount,
  };
}

export function formatUtcDateLabel(dateKey: string): string {
  const ms = Date.parse(`${dateKey}T00:00:00Z`);
  if (!Number.isFinite(ms)) return dateKey;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(ms));
}
