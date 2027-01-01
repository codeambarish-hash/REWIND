import { memo, useMemo } from 'react';
import { ArrowLeft, Link2 } from 'lucide-react';
import type { GitHubActivityReport } from '../../server/githubTypes';
import { CUBE_LAYERS, getLayerMetaBySlab, type SlabIndex } from '../scene/cubeMath';
import {
  deriveRewindInsights,
  formatTrackedMetricValue,
  type RewindInsights,
} from '../utils/rewindInsights';
import { formatUtcDateLabel } from '../utils/heatmapMath';
import { AnimatedNumber } from './AnimatedNumber';

interface CubeLayerPanelProps {
  selectedLayer: SlabIndex;
  onSelectLayer: (layer: SlabIndex | null) => void;
  report: GitHubActivityReport | null;
  insights?: RewindInsights | null;
  connected: boolean;
  onJumpToConnect: () => void;
  onOpenStoryScene: (sceneIndex: number) => void;
  reducedMotion: boolean;
}

export const CubeLayerPanel = memo(function CubeLayerPanel({
  selectedLayer,
  onSelectLayer,
  report,
  insights: providedInsights,
  connected,
  onJumpToConnect,
  onOpenStoryScene,
  reducedMotion,
}: CubeLayerPanelProps) {
  const meta = getLayerMetaBySlab(selectedLayer);
  const derivedInsights = useMemo(
    () => (providedInsights !== undefined ? null : report ? deriveRewindInsights(report) : null),
    [providedInsights, report],
  );
  const insights = providedInsights !== undefined ? providedInsights : derivedInsights;

  // Map slabIndex -> corresponding Phase 4 story chapter index (0-based):
  // Layer 1 (Top, slab 2) -> Chapter 02 Your Coding Year (index 1)
  // Layer 2 (Middle, slab 1) -> Chapter 04 Pull Request Journey (index 3)
  // Layer 3 (Bottom, slab 0) -> Chapter 05 Issue Explorer (index 4)
  const targetSceneIndex = meta.layerNumber === 1 ? 1 : meta.layerNumber === 2 ? 3 : 4;

  return (
    <aside
      aria-label={`${meta.shortLabel} details`}
      data-testid="cube-layer-panel"
      data-layer-number={String(meta.layerNumber)}
      className="quorum-scene-enter w-full max-w-[460px] rounded-xl border border-white/[0.14] bg-[#060C1A]/90 p-5 shadow-[0_24px_70px_-20px_rgba(3,6,14,0.95)] backdrop-blur-md sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-xs font-medium text-[#7BA9FF]">
          Layer 0{meta.layerNumber} · 9 Cobalt Cubes
        </p>
        <button
          type="button"
          onClick={() => onSelectLayer(null)}
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md border border-white/[0.14] px-2.5 py-1 text-xs font-medium text-[#DCE7FA] transition-colors hover:border-[#4F8BFF]/60 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Cube
        </button>
      </div>

      <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-[#F2F6FF] sm:text-2xl">
        {meta.title}
      </h2>
      <p className="mt-1.5 text-xs leading-relaxed text-[#9BB0D1]">{meta.description}</p>

      {/* Quick switcher between the 3 horizontal layers */}
      <div
        role="tablist"
        aria-label="Cube layers"
        className="mt-4 flex items-center gap-1.5 border-y border-white/[0.08] py-2.5"
      >
        {CUBE_LAYERS.map((layer) => {
          const active = layer.slabIndex === selectedLayer;
          return (
            <button
              key={layer.slabIndex}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectLayer(layer.slabIndex)}
              className={`min-h-[34px] flex-1 cursor-pointer rounded-md border px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                active
                  ? 'border-[#4F8BFF]/70 bg-[#102659] text-[#F2F6FF]'
                  : 'border-transparent text-[#9BB0D1] hover:bg-white/[0.06] hover:text-[#F2F6FF]'
              }`}
            >
              L{layer.layerNumber}:{' '}
              {layer.layerNumber === 1 ? 'Commits' : layer.layerNumber === 2 ? 'PRs' : 'Repos'}
            </button>
          );
        })}
      </div>

      {!report ? (
        <div className="mt-5">
          <p className="text-sm leading-relaxed text-[#A8BAD8]">
            {connected
              ? 'GitHub is connected. Collect your 2026 activity to inspect verified metrics for this layer.'
              : 'Connect GitHub to load verified 2026 data for codeambarish-hash. No sample numbers are shown.'}
          </p>
          <button
            type="button"
            onClick={onJumpToConnect}
            className="quorum-cta mt-4 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md px-5 py-2 text-xs font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            {connected ? 'Collect 2026 Activity' : 'Connect GitHub'}
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {/* Layer 1 (Top): Contribution Activity */}
          {meta.layerNumber === 1 && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[#7F94B8]">Public commits</p>
                  <p className="mt-1 text-2xl font-bold text-[#F2F6FF]">
                    <AnimatedNumber
                      metric={report.ownerContributions.commits}
                      reducedMotion={reducedMotion}
                    />
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#7F94B8]">Calendar total</p>
                  <p className="mt-1 text-2xl font-bold text-[#F2F6FF]">
                    <AnimatedNumber
                      metric={report.ownerContributions.calendarTotalContributions}
                      reducedMotion={reducedMotion}
                    />
                  </p>
                </div>
              </div>

              <div className="border-t border-white/[0.08] pt-3 text-xs text-[#9BB0D1] tabular-nums">
                Active days in 2026:{' '}
                <span className="font-mono font-medium text-[#F2F6FF]">
                  {insights?.calendarDaysCount ? insights.activeDaysCount : 'Unavailable'}
                </span>
                {insights && insights.longestStreak2026 > 0 ? (
                  <>
                    {' '}
                    · Longest 2026 streak:{' '}
                    <span className="font-mono font-medium text-[#F2F6FF]">
                      {insights.longestStreak2026}d
                    </span>
                  </>
                ) : null}
              </div>

              {insights && insights.topActiveDays.length > 0 && (
                <div className="border-t border-white/[0.08] pt-3">
                  <p className="text-xs font-medium text-[#7BA9FF]">Most active days (UTC)</p>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#C7DCFF]">
                    {insights.topActiveDays.slice(0, 3).map((d) => (
                      <li key={d.date} className="flex items-center justify-between tabular-nums">
                        <span>{formatUtcDateLabel(d.date)}</span>
                        <span className="font-mono font-medium text-[#F2F6FF]">
                          {d.count} {d.count === 1 ? 'contribution' : 'contributions'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {/* Layer 2 (Middle): Pull Requests & Code Reviews */}
          {meta.layerNumber === 2 && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-xs text-[#7F94B8]">PRs opened</p>
                  <p className="mt-1 text-2xl font-bold text-[#F2F6FF]">
                    <AnimatedNumber
                      metric={report.ownerContributions.pullRequestsOpened}
                      reducedMotion={reducedMotion}
                    />
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#7F94B8]">PRs merged</p>
                  <p className="mt-1 text-2xl font-bold text-[#F2F6FF]">
                    <AnimatedNumber
                      metric={report.ownerContributions.pullRequestsMerged}
                      reducedMotion={reducedMotion}
                    />
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#7F94B8]">Reviews</p>
                  <p className="mt-1 text-2xl font-bold text-[#F2F6FF]">
                    <AnimatedNumber
                      metric={report.ownerContributions.codeReviewsSubmitted}
                      reducedMotion={reducedMotion}
                    />
                  </p>
                </div>
              </div>

              <p className="border-t border-white/[0.08] pt-3 text-xs text-[#9BB0D1]">
                External PRs received on public repos (excluded from owner totals):{' '}
                <span className="font-mono font-medium text-[#F2F6FF]">
                  {formatTrackedMetricValue(
                    report.repositoryReceivedActivity.externalPullRequestsOpened,
                  )}
                </span>
              </p>
            </>
          )}

          {/* Layer 3 (Bottom): Issues & Repositories */}
          {meta.layerNumber === 3 && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-xs text-[#7F94B8]">Issues open</p>
                  <p className="mt-1 text-2xl font-bold text-[#F2F6FF]">
                    <AnimatedNumber
                      metric={report.ownerContributions.issuesOpened}
                      reducedMotion={reducedMotion}
                    />
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#7F94B8]">Issues closed</p>
                  <p className="mt-1 text-2xl font-bold text-[#F2F6FF]">
                    <AnimatedNumber
                      metric={report.ownerContributions.issuesClosed}
                      reducedMotion={reducedMotion}
                    />
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#7F94B8]">Repos (2026)</p>
                  <p className="mt-1 text-2xl font-bold text-[#F2F6FF]">
                    <AnimatedNumber
                      metric={report.ownerContributions.repositoriesCreated}
                      reducedMotion={reducedMotion}
                    />
                  </p>
                </div>
              </div>

              {insights && insights.recentRepos2026.length > 0 && (
                <div className="border-t border-white/[0.08] pt-3">
                  <p className="text-xs font-medium text-[#7BA9FF]">Newest repositories created in 2026</p>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#C7DCFF]">
                    {insights.recentRepos2026.slice(0, 3).map((repo) => (
                      <li key={repo.id} className="flex items-center justify-between gap-3">
                        <a
                          href={repo.url}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate font-mono text-[#E8F0FF] hover:text-[#7BA9FF]"
                        >
                          {repo.name}
                        </a>
                        <span className="shrink-0 font-mono text-[11px] text-[#7F94B8] tabular-nums">
                          {repo.createdAt.slice(0, 10)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => onOpenStoryScene(targetSceneIndex)}
            className="w-full cursor-pointer rounded-md border border-[#4F8BFF]/40 bg-[#0C1936] px-4 py-2.5 text-xs font-semibold text-[#E8F0FF] transition-colors hover:border-[#7FB2FF]/70 hover:bg-[#142752] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
          >
            Open in Rewind Story →
          </button>
        </div>
      )}
    </aside>
  );
});
