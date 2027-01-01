import { memo, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Database } from 'lucide-react';
import type { StoryChapterNarrative } from '../../utils/developerStoryEngine';

interface NarrativeChapterStageProps {
  chapters: StoryChapterNarrative[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  reducedMotion: boolean;
}

export const NarrativeChapterStage = memo(function NarrativeChapterStage({
  chapters,
  activeIndex,
  onSelectIndex,
  reducedMotion,
}: NarrativeChapterStageProps) {
  const safeIndex = Math.max(0, Math.min(activeIndex, chapters.length - 1));
  const chapter = chapters[safeIndex];

  const handlePrev = useCallback(() => {
    onSelectIndex(safeIndex > 0 ? safeIndex - 1 : chapters.length - 1);
  }, [chapters.length, onSelectIndex, safeIndex]);

  const handleNext = useCallback(() => {
    onSelectIndex(safeIndex < chapters.length - 1 ? safeIndex + 1 : 0);
  }, [chapters.length, onSelectIndex, safeIndex]);

  if (!chapter) return null;

  const progressPct = ((safeIndex + 1) / chapters.length) * 100;

  return (
    <div
      className="quorum-glass-panel rounded-2xl p-5 sm:p-7 lg:p-8"
      data-testid="ai-narrative-stage"
    >
      {/* Chapter progress bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs font-medium tracking-wider text-[#7BA9FF] tabular-nums">
          CHAPTER {String(chapter.chapterNumber).padStart(2, '0')} OF{' '}
          {String(chapters.length).padStart(2, '0')} · {chapter.label.toUpperCase()}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous narrative chapter"
            data-testid="ai-chapter-prev"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-white/[0.14] bg-[#081226] text-[#DCE7FA] transition-colors hover:border-[#4F8BFF]/60 hover:bg-[#101E3A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next narrative chapter"
            data-testid="ai-chapter-next"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-white/[0.14] bg-[#081226] text-[#DCE7FA] transition-colors hover:border-[#4F8BFF]/60 hover:bg-[#101E3A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
        <div
          className={`h-full rounded-full bg-gradient-to-r from-[#1D5BFF] to-[#7BA9FF] ${
            reducedMotion ? '' : 'transition-all duration-300 ease-out'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Interactive chapter tabs */}
      <div
        role="tablist"
        aria-label="2026 developer story chapters"
        className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7"
      >
        {chapters.map((item, idx) => {
          const selected = idx === safeIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-testid={`ai-chapter-tab-${idx}`}
              onClick={() => onSelectIndex(idx)}
              className={`min-w-0 cursor-pointer rounded-md border px-2.5 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                selected
                  ? 'border-[#4F8BFF]/70 bg-[#102249] text-[#F2F6FF]'
                  : 'border-white/[0.08] bg-[#060E20]/70 text-[#8FA3C4] hover:border-white/[0.2] hover:text-[#DCE7FA]'
              }`}
            >
              <span className="block font-mono text-[10px] opacity-80 tabular-nums">
                {String(item.chapterNumber).padStart(2, '0')}
              </span>
              <span className="mt-0.5 block truncate text-xs font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active chapter content panel */}
      <div
        key={chapter.id}
        role="tabpanel"
        aria-label={chapter.title}
        data-testid="ai-chapter-active-panel"
        className={`mt-7 grid gap-6 border-t border-white/[0.09] pt-7 lg:grid-cols-12 lg:items-center ${
          reducedMotion ? '' : 'quorum-scene-enter'
        }`}
      >
        <div className="min-w-0 lg:col-span-8">
          <h3 className="font-display text-2xl font-bold tracking-tight text-[#F2F6FF] sm:text-3xl">
            {chapter.title}
          </h3>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#C2D4F2] sm:text-base">
            {chapter.narrative}
          </p>

          {/* Explicit separation: Verified Evidence & API Source */}
          <div className="mt-6 flex flex-col gap-1.5 border-t border-white/[0.08] pt-4 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
            <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-[#7BA9FF]">
              <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="break-words">Verified Evidence: {chapter.evidence}</span>
            </span>
            <span className="text-[#7F94B8]">Source: {chapter.source}</span>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-4">
          <div className="rounded-xl border border-[#4F8BFF]/30 bg-[#050D1E] p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7BA9FF]">
              {chapter.statLabel}
            </p>
            <p
              className={`mt-2 break-words font-mono font-bold tabular-nums ${
                chapter.isAvailable
                  ? 'text-2xl text-[#F2F6FF] sm:text-3xl'
                  : 'text-lg text-[#7F94B8]'
              }`}
            >
              {chapter.statValue}
            </p>
            <p className="mt-2 text-[11px] text-[#7F94B8]">
              {chapter.isAvailable
                ? 'Directly derived from 2026 UTC records'
                : 'Not returned for this session'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});
