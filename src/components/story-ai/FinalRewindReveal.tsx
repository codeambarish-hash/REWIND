import { memo, useState } from 'react';
import { ArrowDown, FileDown, RotateCcw } from 'lucide-react';
import type { FinalRewindSummary } from '../../utils/developerStoryEngine';
import { getMonogramInitials } from '../../utils/reportAvatar';

interface FinalRewindRevealProps {
  finalReveal: FinalRewindSummary;
  includeAiStory: boolean;
  isExportingPdf: boolean;
  exportStatus: string | null;
  exportError: string | null;
  onReplayStory: () => void;
  onDownloadYearbookPdf: () => void;
  onJumpToReport: () => void;
}

export const FinalRewindReveal = memo(function FinalRewindReveal({
  finalReveal,
  includeAiStory,
  isExportingPdf,
  exportStatus,
  exportError,
  onReplayStory,
  onDownloadYearbookPdf,
  onJumpToReport,
}: FinalRewindRevealProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const heroStats = [
    { label: 'Total Contributions', value: finalReveal.totalContributions },
    { label: 'Total Commits', value: finalReveal.totalCommits },
    { label: 'Top Language', value: finalReveal.topLanguage },
    { label: 'Most Active Repo', value: finalReveal.mostActiveRepository },
    { label: 'Biggest Milestone', value: finalReveal.biggestMilestone },
    { label: 'Developer Identity', value: finalReveal.developerIdentity },
  ];

  return (
    <div
      className="rounded-2xl border border-[#4F8BFF]/40 bg-gradient-to-br from-[#071533] via-[#071024] to-[#03060E] p-6 sm:p-9 lg:p-12"
      data-testid="final-rewind-reveal"
    >
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          {finalReveal.avatarUrl && !avatarFailed ? (
            <img
              src={finalReveal.avatarUrl}
              alt={`${finalReveal.login} profile portrait`}
              width={84}
              height={84}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              data-testid="final-reveal-avatar"
              className="h-[68px] w-[68px] shrink-0 rounded-full border-2 border-[#7BA9FF]/75 object-cover sm:h-[84px] sm:w-[84px]"
            />
          ) : (
            <div
              aria-hidden="true"
              data-testid="final-reveal-avatar"
              className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-full border-2 border-[#7BA9FF]/75 bg-[#0C1A38] font-display text-xl font-bold text-[#E8F0FF] sm:h-[84px] sm:w-[84px] sm:text-2xl"
            >
              {getMonogramInitials(finalReveal.displayName, finalReveal.login)}
            </div>
          )}

          <div className="min-w-0">
            <p className="font-mono text-xs font-semibold tracking-wider text-[#7BA9FF]">
              FINAL REWIND · 2026 UTC
            </p>
            <h3
              className="mt-1 break-words font-display text-2xl font-extrabold tracking-tight text-[#F2F6FF] sm:text-4xl lg:text-[2.6rem]"
              style={{ lineHeight: 1.06 }}
            >
              {finalReveal.heading}
            </h3>
            <p className="mt-1.5 break-all font-mono text-xs text-[#BFD4F7] sm:text-sm">
              {finalReveal.displayName} · @{finalReveal.login}
            </p>
          </div>
        </div>
      </div>

      <dl className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {heroStats.map((stat) => (
          <div
            key={stat.label}
            className="min-w-0 rounded-xl border border-white/[0.1] bg-[#040A18]/85 p-4 sm:p-5"
          >
            <dt className="text-[11px] font-medium uppercase tracking-wider text-[#8FA3C4]">
              {stat.label}
            </dt>
            <dd
              className={`mt-2 break-words font-display text-xl font-bold sm:text-2xl ${
                stat.value === 'Unavailable' || stat.value === 'None verified'
                  ? 'text-[#7F94B8]'
                  : 'text-[#F2F6FF]'
              }`}
            >
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      {finalReveal.traitTitles.length > 0 ? (
        <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-[#BFD4F7]">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#7BA9FF]">
            Verified Traits:
          </span>
          {finalReveal.traitTitles.map((title) => (
            <span
              key={title}
              className="rounded-md border border-[#4F8BFF]/35 bg-[#091836] px-2.5 py-1 font-medium text-[#E8F0FF]"
            >
              {title}
            </span>
          ))}
        </div>
      ) : null}

      <p className="mt-6 max-w-3xl text-sm leading-relaxed text-[#C2D4F2] sm:text-base">
        {finalReveal.closingLine}
      </p>

      {/* Direct Replay & Report Download Controls */}
      <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-white/[0.1] pt-6">
        <button
          type="button"
          onClick={onReplayStory}
          data-testid="final-reveal-replay"
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.18] bg-[#081226] px-5 py-2.5 text-sm font-semibold text-[#E8F0FF] whitespace-nowrap transition-colors hover:border-[#4F8BFF]/60 hover:bg-[#101E3A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
        >
          <RotateCcw className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
          Replay Story
        </button>

        <button
          type="button"
          disabled={isExportingPdf}
          onClick={onDownloadYearbookPdf}
          data-testid="final-reveal-download-pdf"
          className="quorum-cta inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
        >
          <FileDown className="h-4 w-4" aria-hidden="true" />
          {isExportingPdf
            ? 'Generating PDF…'
            : includeAiStory
              ? 'Download 6-Page Yearbook PDF'
              : 'Download 5-Page Report PDF'}
        </button>

        <button
          type="button"
          onClick={onJumpToReport}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.12] bg-transparent px-4 py-2.5 text-sm font-medium text-[#BFD4F7] whitespace-nowrap transition-colors hover:bg-white/[0.05] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
        >
          Full Report &amp; Social Cards
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {exportStatus ? (
        <p
          role="status"
          aria-live="polite"
          data-testid="final-reveal-export-status"
          className="mt-3 text-xs font-medium text-[#7BA9FF]"
        >
          {exportStatus}
        </p>
      ) : null}
      {exportError ? (
        <p role="alert" className="mt-3 text-xs font-medium text-[#FCA5A5]">
          {exportError}
        </p>
      ) : null}
    </div>
  );
});
