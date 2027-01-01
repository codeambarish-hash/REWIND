import { memo, useMemo, useState } from 'react';
import type { ContributionCalendarDay, TrackedMetric } from '../../server/githubTypes';
import {
  buildHeatmapWeeks2026,
  formatUtcDateLabel,
  type HeatmapCell,
  type IntensityLevel,
} from '../utils/heatmapMath';

interface ContributionHeatmapProps {
  days: ContributionCalendarDay[];
  totalMetric: TrackedMetric<number>;
}

const INTENSITY_CLASSES: Record<IntensityLevel, string> = {
  0: 'bg-[#091224] border-white/[0.06]',
  1: 'bg-[#0E2B6E] border-[#1D5BFF]/30',
  2: 'bg-[#1746B5] border-[#4F8BFF]/40',
  3: 'bg-[#1D5BFF] border-[#78ADFF]/55',
  4: 'bg-[#6BA4FF] border-[#CBE0FF]/75 shadow-[0_0_8px_rgba(79,139,255,0.45)]',
};

const LEVEL_LABELS: Record<IntensityLevel, string> = {
  0: 'No contributions',
  1: 'Level 1',
  2: 'Level 2',
  3: 'Level 3',
  4: 'Level 4',
};

const WEEKDAY_ROWS: Array<{ row: number; label: string }> = [
  { row: 1, label: 'Mon' },
  { row: 3, label: 'Wed' },
  { row: 5, label: 'Fri' },
];

export const ContributionHeatmap = memo(function ContributionHeatmap({
  days,
  totalMetric,
}: ContributionHeatmapProps) {
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);

  const grid = useMemo(() => buildHeatmapWeeks2026(days), [days]);

  const monthByWeek = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of grid.monthLabels) {
      map.set(m.weekIndex, m.label);
    }
    return map;
  }, [grid.monthLabels]);

  const calendarMatrix = useMemo(
    () => (
      <div className="mt-5 overflow-x-auto pb-2">
        <div className="w-full min-w-[740px]">
          <div className="mb-1.5 flex pl-8" aria-hidden="true">
            <div className="grid w-full grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px] lg:gap-1">
              {grid.weeks.map((_, weekIdx) => (
                <div key={weekIdx} className="relative h-3.5 text-[10px] leading-none text-[#7F94B8]">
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
              className="mr-2 grid w-6 shrink-0 grid-rows-7 gap-[3px] text-[10px] leading-none text-[#7F94B8] lg:gap-1"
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
              aria-label="2026 GitHub contribution calendar heatmap"
              className="grid w-full grid-cols-[repeat(53,minmax(0,1fr))] gap-[3px] lg:gap-1"
              onMouseLeave={() => setSelectedCell(null)}
            >
              {grid.weeks.map((week, weekIdx) => (
                <div key={weekIdx} role="row" className="grid grid-rows-7 gap-[3px] lg:gap-1">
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
                        aria-label={`${formatUtcDateLabel(cell.date)}: ${cell.count} ${
                          cell.count === 1 ? 'contribution' : 'contributions'
                        }`}
                        title={`${formatUtcDateLabel(cell.date)}: ${cell.count} ${
                          cell.count === 1 ? 'contribution' : 'contributions'
                        }`}
                        onMouseEnter={() => setSelectedCell(cell)}
                        onFocus={() => setSelectedCell(cell)}
                        onBlur={() => setSelectedCell(null)}
                        className={`aspect-square w-full cursor-pointer rounded-[2px] border transition-transform duration-100 hover:scale-125 focus-visible:z-10 focus-visible:scale-125 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-[#CBE0FF] lg:rounded-[3px] ${INTENSITY_CLASSES[cell.intensity]}`}
                      />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    ),
    [grid.weeks, monthByWeek],
  );

  if (totalMetric.availability === 'unavailable' || grid.daysRecorded === 0) {
    return (
      <div
        className="mt-8 border-t border-white/[0.08] pt-6"
        data-testid="contribution-heatmap-unavailable"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
          <p className="text-xs font-medium text-[#7BA9FF]">
            2026 Contribution Heatmap
          </p>
          <p className="text-xs text-[#7F94B8]">Unavailable</p>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#7F94B8]">
          {totalMetric.note ||
            'Contribution calendar data was not returned by GitHub GraphQL for this session.'}
        </p>
      </div>
    );
  }

  return (
    <div
      className="mt-8 border-t border-white/[0.08] pt-6"
      data-testid="contribution-heatmap"
    >
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
        <div>
          <p className="text-xs font-medium text-[#7BA9FF]">
            2026 Contribution Heatmap (UTC)
          </p>
          <p className="mt-1 text-xs text-[#9BB0D1] tabular-nums">
            <span className="font-mono font-medium text-[#F2F6FF]">
              {grid.totalContributions}
            </span>{' '}
            contributions across{' '}
            <span className="font-mono font-medium text-[#F2F6FF]">
              {grid.activeDays}
            </span>{' '}
            active {grid.activeDays === 1 ? 'day' : 'days'} ({grid.daysRecorded} days recorded)
          </p>
        </div>

        <p className="min-h-[1rem] font-mono text-xs text-[#CBE0FF] tabular-nums">
          {selectedCell ? (
            <>
              {formatUtcDateLabel(selectedCell.date)} · {selectedCell.count}{' '}
              {selectedCell.count === 1 ? 'contribution' : 'contributions'} ·{' '}
              {LEVEL_LABELS[selectedCell.intensity]}
            </>
          ) : (
            <span className="font-sans text-[#7F94B8]">
              Hover or focus a day to inspect
            </span>
          )}
        </p>
      </div>

      {/* Full-width 53-column grid on desktop, crisp horizontal scroll on mobile */}
      {calendarMatrix}

      {/* Cobalt intensity legend */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7F94B8]">
        <span>
          Source: GitHub GraphQL <span className="font-mono text-[#9BB0D1]">contributionCalendar</span>
        </span>
        <div className="flex items-center gap-1.5" aria-label="Contribution intensity legend">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as IntensityLevel[]).map((level) => (
            <span
              key={level}
              className={`inline-block h-[10px] w-[10px] rounded-[2px] border ${INTENSITY_CLASSES[level]}`}
              aria-hidden="true"
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
});
