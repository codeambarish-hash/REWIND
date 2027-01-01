import { memo } from 'react';
import { Layers, RotateCcw } from 'lucide-react';
import type { GitHubRewindState } from '../hooks/useGitHubRewind';
import { GitHubConnectionPanel } from './GitHubConnectionPanel';

interface RewindPlaceholderSectionProps {
  isSplit: boolean;
  onToggleSplit: () => void;
  onBackToHero: () => void;
  rewindState: GitHubRewindState;
}

const DATA_LAYERS = [
  {
    index: '01',
    title: 'Layer 1 · Contribution Activity',
    description:
      'Top 9 cobalt cubes mapped to verified 2026 commits, calendar totals, active days, and longest 2026 streak.',
  },
  {
    index: '02',
    title: 'Layer 2 · Pull Requests & Reviews',
    description:
      'Middle 9 cobalt cubes mapped to pull requests opened, merged, and code reviews submitted in 2026.',
  },
  {
    index: '03',
    title: 'Layer 3 · Issues & Repositories',
    description:
      'Bottom 9 cobalt cubes mapped to issues opened, closed, and repositories created strictly inside 2026 UTC.',
  },
] as const;

export const RewindPlaceholderSection = memo(function RewindPlaceholderSection({
  isSplit,
  onToggleSplit,
  onBackToHero,
  rewindState,
}: RewindPlaceholderSectionProps) {
  return (
    <section
      id="rewind-preview"
      aria-labelledby="rewind-preview-heading"
      className="quorum-deferred-section relative z-10 scroll-mt-16 border-t border-white/[0.08] bg-[#040814]"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 lg:px-12 lg:py-28">
        {/* Phase 2 connection heading preserved */}
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
              GitHub OAuth &amp; Verified 2026 Data
            </p>
            <h2
              id="rewind-preview-heading"
              className="mt-4 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] sm:text-4xl lg:text-[2.75rem]"
              style={{ textWrap: 'balance', lineHeight: 1.08 }}
            >
              Connect GitHub to power your rewind
            </h2>
          </div>

          <div className="lg:col-span-5 lg:pb-1">
            <p className="max-w-xl text-base leading-relaxed text-[#9BB0D1]">
              Authorize read-only access to collect, filter, and validate public 2026 activity for
              codeambarish-hash inside January 1 through December 31, 2026 (UTC). Collected data
              powers the 3D cube layers, the eight-chapter Rewind Story, Developer Identity, Deep
              Analytics, your Developer Story &amp; Yearbook, and the exportable Rewind Report
              above.
            </p>
          </div>
        </div>

        {/* Preserved GitHub OAuth & Phase 2 collection panel + full-width heatmap */}
        <GitHubConnectionPanel rewindState={rewindState} />

        {/* Semantic 3D Cube layer legend */}
        <div id="upcoming-chapters" className="mt-16 grid gap-10 md:grid-cols-3">
          {DATA_LAYERS.map((layer) => (
            <article
              key={layer.index}
              className="flex flex-col justify-between border-t border-white/[0.12] pt-6"
            >
              <div>
                <p className="font-mono text-xs font-medium text-[#7BA9FF] tabular-nums">
                  {layer.index}
                </p>
                <h3 className="mt-3 font-display text-lg font-semibold tracking-tight text-[#F2F6FF]">
                  {layer.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#9BB0D1]">
                  {layer.description}
                </p>
              </div>
              <p className="mt-6 text-xs font-medium text-[#6C82A6]">
                9 individual cobalt-glass cubes
              </p>
            </article>
          ))}
        </div>

        {/* Quiet navigation actions back to the 3D centerpiece */}
        <div className="mt-16 flex flex-wrap items-center gap-4 border-t border-white/[0.08] pt-8">
          <button
            type="button"
            onClick={onBackToHero}
            className="quorum-cta inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-6 py-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Return to 3D Centerpiece
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleSplit();
              onBackToHero();
            }}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.16] bg-[#091224] px-5 py-3 text-sm font-medium text-[#E6EEFF] transition-colors duration-150 hover:border-[#4F8BFF]/60 hover:bg-[#101E3A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
          >
            <Layers className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
            {isSplit ? 'View Assembled Cube' : 'Inspect Three Slabs'}
          </button>
        </div>
      </div>
    </section>
  );
});
