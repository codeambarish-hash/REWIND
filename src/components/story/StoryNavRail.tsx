import { memo, useState } from 'react';
import { ArrowLeft, ArrowRight, List, RotateCcw, SkipForward, X } from 'lucide-react';
import { STORY_CHAPTERS, TOTAL_STORY_CHAPTERS } from './storyChapters';

interface StoryNavRailProps {
  activeScene: number;
  inStoryViewport: boolean;
  onSelectScene: (sceneIndex: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onSkipIntro: () => void;
  onReplay: () => void;
}

export const StoryNavRail = memo(function StoryNavRail({
  activeScene,
  inStoryViewport,
  onSelectScene,
  onPrev,
  onNext,
  onSkipIntro,
  onReplay,
}: StoryNavRailProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const current = STORY_CHAPTERS[activeScene] ?? STORY_CHAPTERS[0];
  const progressPct = ((activeScene + 1) / TOTAL_STORY_CHAPTERS) * 100;

  const handleSelect = (idx: number) => {
    setMobileMenuOpen(false);
    onSelectScene(idx);
  };

  return (
    <>
      {/* Compact sticky horizontal documentary bar directly under fixed header */}
      <div
        aria-label="Story chapter navigation"
        className="sticky top-16 z-20 border-b border-white/[0.08] bg-[#040915]/92 backdrop-blur-md"
      >
        <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-8 lg:px-12">
          {/* Chapter readout / mobile menu trigger */}
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-story-chapters-menu"
              aria-label="Toggle chapter list"
              className="inline-flex min-h-[34px] min-w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-md border border-white/[0.12] bg-[#070E1E] text-[#DCE7FA] transition-colors hover:border-[#4F8BFF]/55 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <List className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <span className="shrink-0 font-mono font-semibold text-[#7BA9FF] tabular-nums">
              {current.code} / 0{TOTAL_STORY_CHAPTERS}
            </span>
            <span aria-hidden="true" className="text-[#4F6285]">
              ·
            </span>
            <span className="truncate font-medium text-[#E8F0FF]">{current.title}</span>
          </div>

          {/* Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {activeScene === 0 && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSkipIntro();
                }}
                className="hidden min-h-[34px] cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-medium text-[#9BB0D1] whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] sm:inline-flex"
              >
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                Skip Intro
              </button>
            )}

            {activeScene > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onReplay();
                }}
                aria-label="Replay story from The Beginning"
                className="hidden min-h-[34px] cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-medium text-[#9BB0D1] whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] sm:inline-flex"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Replay
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onPrev();
              }}
              disabled={activeScene === 0}
              aria-label="Previous chapter"
              className="inline-flex min-h-[34px] min-w-[34px] cursor-pointer items-center justify-center gap-1 rounded-md border border-white/[0.12] bg-[#070E1E] px-2.5 text-xs font-medium text-[#DCE7FA] whitespace-nowrap shrink-0 transition-colors hover:border-[#4F8BFF]/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Prev</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNext();
              }}
              disabled={activeScene === TOTAL_STORY_CHAPTERS - 1}
              aria-label="Next chapter"
              className="inline-flex min-h-[34px] min-w-[34px] cursor-pointer items-center justify-center gap-1 rounded-md border border-[#4F8BFF]/50 bg-[#0D2152] px-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#143075] disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              <span className="hidden sm:inline">Next</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Continuous thin cobalt progress rail */}
        <div
          role="progressbar"
          aria-valuenow={activeScene + 1}
          aria-valuemin={1}
          aria-valuemax={TOTAL_STORY_CHAPTERS}
          aria-label="Rewind story progress"
          className="h-[2px] w-full bg-white/[0.06]"
        >
          <div
            className="h-full origin-left bg-gradient-to-r from-[#1D5BFF] to-[#87B8FF] transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${progressPct / 100})` }}
          />
        </div>

        {/* Compact mobile/tablet dropdown chapter selector */}
        {mobileMenuOpen && (
          <nav
            id="mobile-story-chapters-menu"
            aria-label="Jump to story chapter"
            className="border-t border-white/[0.08] bg-[#050C1B]/98 px-4 py-3 lg:hidden"
          >
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {STORY_CHAPTERS.map((chapter) => {
                const isActive = chapter.index === activeScene;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => handleSelect(chapter.index)}
                    aria-current={isActive ? 'step' : undefined}
                    className={`flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                      isActive
                        ? 'bg-[#102659] text-[#F2F6FF]'
                        : 'text-[#A8BAD8] hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <span className="font-mono text-[11px] text-[#7BA9FF]">{chapter.code}</span>
                    <span>{chapter.title}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* Desktop chapter jump strip */}
        <div
          role="tablist"
          aria-label="Story chapters"
          className="mx-auto hidden max-w-[1440px] gap-1 overflow-x-auto px-4 py-1.5 sm:px-8 lg:flex lg:px-12"
        >
          {STORY_CHAPTERS.map((chapter) => {
            const isActive = chapter.index === activeScene;
            return (
              <button
                key={chapter.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelect(chapter.index)}
                className={`inline-flex min-h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                  isActive
                    ? 'bg-[#102659] text-[#F2F6FF]'
                    : 'text-[#8FA3C4] hover:bg-white/[0.05] hover:text-[#E8F0FF]'
                }`}
              >
                <span className="font-mono text-[10px] text-[#7BA9FF]">{chapter.code}</span>
                {chapter.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating right-edge chapter indicator rail on xl desktop when viewing story */}
      <nav
        aria-label="Chapter progress dots"
        className={`fixed right-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-end gap-2.5 transition-opacity duration-300 xl:flex 2xl:right-5 ${
          inStoryViewport ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        {STORY_CHAPTERS.map((chapter) => {
          const isActive = chapter.index === activeScene;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => onSelectScene(chapter.index)}
              aria-label={`Jump to chapter ${chapter.code}: ${chapter.title}`}
              aria-current={isActive ? 'step' : undefined}
              className="group flex cursor-pointer items-center gap-2 py-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
            >
              <span
                className={`rounded bg-[#040915]/90 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-all duration-200 pointer-events-none ${
                  isActive
                    ? 'text-[#E8F0FF] opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 2xl:opacity-100 2xl:translate-x-0 2xl:bg-transparent 2xl:px-0'
                    : 'text-[#8FA3C4] opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0'
                }`}
              >
                {chapter.shortLabel}
              </span>
              <span
                aria-hidden="true"
                className={`block rounded-full transition-all duration-200 ${
                  isActive
                    ? 'h-5 w-1.5 bg-[#6BA4FF] shadow-[0_0_10px_rgba(79,139,255,0.65)]'
                    : 'h-1.5 w-1.5 bg-white/25 group-hover:bg-[#7BA9FF]'
                }`}
              />
            </button>
          );
        })}
      </nav>
    </>
  );
});
