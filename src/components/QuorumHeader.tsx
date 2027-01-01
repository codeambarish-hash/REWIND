import { memo } from 'react';

interface QuorumHeaderProps {
  onExplore: () => void;
}

export const QuorumHeader = memo(function QuorumHeader({ onExplore }: QuorumHeaderProps) {
  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-white/[0.07] bg-[#03060E]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-5 sm:px-8 lg:px-12">
        {/* Zone 1: Single text wordmark */}
        <a
          href="#top"
          className="font-display text-sm font-bold tracking-tight text-[#F2F6FF] whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF] sm:text-[15px]"
        >
          GitHub Rewind
        </a>

        {/* Zone 2: Concise single-line nav links */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-4 text-xs font-medium text-[#8FA3C4] lg:flex lg:text-sm xl:gap-6"
        >
          <a
            href="#top"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
          >
            Centerpiece
          </a>
          <a
            href="#rewind-story"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
          >
            Story
          </a>
          <a
            href="#developer-identity"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
          >
            Identity
          </a>
          <a
            href="#deep-analytics"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
          >
            Analytics
          </a>
          <a
            href="#ai-developer-story"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
          >
            Yearbook
          </a>
          <a
            href="#rewind-report"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
          >
            Report
          </a>
          <a
            href="#rewind-preview"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
          >
            Data Scope
          </a>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onExplore}
            className="whitespace-nowrap shrink-0 cursor-pointer rounded-md border border-[#4F8BFF]/40 bg-[#0C162C]/90 px-4 py-2 text-xs font-semibold text-[#E8F0FF] transition-colors duration-150 hover:border-[#7FB2FF]/70 hover:bg-[#142548] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] sm:text-sm"
          >
            Explore My Rewind
          </button>
        </div>
      </div>
    </header>
  );
});
