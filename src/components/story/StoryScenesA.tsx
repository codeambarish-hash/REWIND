import { memo } from 'react';
import { ArrowUpRight, Layers, Link2, Play, SkipForward } from 'lucide-react';
import type { GitHubAccountInfo, GitHubActivityReport } from '../../../server/githubTypes';
import type { SlabIndex } from '../../scene/cubeMath';
import { formatUtcDateLabel } from '../../utils/heatmapMath';
import { formatTrackedMetricValue, type RewindInsights } from '../../utils/rewindInsights';
import { AnimatedNumber } from '../AnimatedNumber';
import { ContributionHeatmap } from '../ContributionHeatmap';
import { STORY_CHAPTERS } from './storyChapters';
import { StoryDataPrompt } from './StoryDataPrompt';
import { StorySceneFrame } from './StorySceneFrame';

interface StoryScenesAProps {
  report: GitHubActivityReport | null;
  insights: RewindInsights | null;
  connected: boolean;
  connectedAccount: GitHubAccountInfo | null;
  activeScene: number;
  revealedScenes: Record<number, boolean>;
  onSelectScene: (index: number) => void;
  onFocusLayer: (layer: SlabIndex | null) => void;
  onJumpToConnect: () => void;
  onBackToHero: () => void;
  reducedMotion: boolean;
}

export const StoryScenesA = memo(function StoryScenesA({
  report,
  insights,
  connected,
  connectedAccount,
  activeScene,
  revealedScenes,
  onSelectScene,
  onFocusLayer,
  onJumpToConnect,
  onBackToHero,
  reducedMotion,
}: StoryScenesAProps) {
  const displayLogin = report?.connectedUsername || connectedAccount?.login || 'codeambarish-hash';
  const displayName = connectedAccount?.name || null;
  const avatarUrl = connectedAccount?.avatarUrl || null;

  return (
    <>
      {/* Scene 01 — The Beginning */}
      <StorySceneFrame
        chapter={STORY_CHAPTERS[0]}
        isActive={activeScene === 0}
        isRevealed={Boolean(revealedScenes[0])}
        accentPosition="center"
        showHairlineTop={false}
      >
        <div className="max-w-4xl">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#8FA3C4] sm:text-sm">
            <span className="font-mono text-[#7BA9FF]">Chapter 01</span>
            <span aria-hidden="true">·</span>
            <span>The Beginning</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Jan 1 – Dec 31, 2026 (UTC)</span>
          </div>

          <div className="mt-8 flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`${displayLogin} GitHub avatar`}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-full border border-[#4F8BFF]/40 object-cover sm:h-16 sm:w-16"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-14 w-14 items-center justify-center rounded-full border border-[#4F8BFF]/35 bg-[#0A1733] font-display text-lg font-bold text-[#CBE0FF] sm:h-16 sm:w-16"
              >
                {displayLogin.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div>
              {displayName ? (
                <p className="text-base font-semibold text-[#F2F6FF] sm:text-lg">{displayName}</p>
              ) : null}
              <p className="font-mono text-sm text-[#BFD4F7]">@{displayLogin}</p>
              <p className="mt-0.5 text-xs text-[#7F94B8]">
                {report
                  ? 'Verified 2026 activity loaded'
                  : connected
                    ? 'Connected · ready to collect 2026 activity'
                    : 'Target account · awaiting read-only connection'}
              </p>
            </div>
          </div>

          <h2
            id="story-scene-beginning-heading"
            className="quorum-headline mt-8 text-[clamp(2.35rem,6.8vw,5.6rem)] font-extrabold text-[#F2F6FF]"
          >
            <span className="block">YOUR YEAR</span>
            <span className="block">IN CODE</span>
            <span className="quorum-year block tabular-nums">2026</span>
          </h2>

          <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#A8BAD8] sm:text-xl">
            Eight cinematic chapters tracing every verified commit, pull request, issue, and
            repository from January 1 through December 31, 2026.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => onSelectScene(1)}
              className="quorum-cta inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-md px-7 py-3 text-sm font-semibold text-white whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Begin the Story
            </button>

            <button
              type="button"
              onClick={() => onSelectScene(1)}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.14] bg-[#070E1E]/80 px-5 py-3 text-sm font-medium text-[#DCE7FA] whitespace-nowrap transition-colors hover:border-[#4F8BFF]/55 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              <SkipForward className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
              Skip Intro
            </button>

            {!report && (
              <button
                type="button"
                onClick={onJumpToConnect}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-md px-4 py-3 text-sm font-medium text-[#9BB0D1] whitespace-nowrap transition-colors hover:text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
              >
                <Link2 className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
                {connected ? 'Collect Live 2026 Data' : 'Connect GitHub'}
              </button>
            )}
          </div>

          <p className="mt-8 max-w-xl text-xs leading-relaxed text-[#7F94B8]">
            Use arrow keys, scroll naturally, or tap chapter dots to move through your year.
            Unavailable metrics are always labeled transparently instead of shown as zero.
          </p>
        </div>
      </StorySceneFrame>

      {/* Scene 02 — Your Coding Year */}
      <StorySceneFrame
        chapter={STORY_CHAPTERS[1]}
        isActive={activeScene === 1}
        isRevealed={Boolean(revealedScenes[1])}
        accentPosition="right"
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#7BA9FF]">
              Chapter 02 · Linked to 3D Cube Layer 1
            </p>
            <h2
              id="story-scene-coding-year-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] text-balance sm:text-5xl"
            >
              Your coding year
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#9BB0D1] sm:text-base">
              The headline volume of your verified public contributions recorded strictly inside
              2026 UTC.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onFocusLayer(2);
              onBackToHero();
            }}
            className="inline-flex min-h-[40px] w-fit shrink-0 cursor-pointer items-center gap-2 rounded-md border border-[#4F8BFF]/40 bg-[#0A1733] px-4 py-2 text-xs font-medium text-[#DCE7FA] whitespace-nowrap transition-colors hover:border-[#7FB2FF]/70 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
          >
            <Layers className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
            Inspect Layer 1 in 3D
          </button>
        </div>

        {!report ? (
          <StoryDataPrompt
            connected={connected}
            onJumpToConnect={onJumpToConnect}
            sceneName="Your Coding Year"
          />
        ) : (
          <div className="mt-12 space-y-10">
            {/* Two monumental focal metrics with subtle cobalt-glass elevation */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="quorum-glass-card rounded-2xl p-7 sm:p-10">
                <p className="text-xs font-medium text-[#7BA9FF]">Public commit contributions</p>
                <p className="mt-4 font-display text-[clamp(2.8rem,6.5vw,5.2rem)] font-bold leading-none text-[#F2F6FF]">
                  <AnimatedNumber
                    metric={report.ownerContributions.commits}
                    reducedMotion={reducedMotion}
                    durationMs={750}
                  />
                </p>
                <p className="mt-4 text-xs leading-relaxed text-[#8FA3C4]">
                  {report.ownerContributions.commits.source}
                  {report.ownerContributions.commits.note
                    ? ` · ${report.ownerContributions.commits.note}`
                    : ''}
                </p>
              </div>

              <div className="quorum-glass-card rounded-2xl p-7 sm:p-10">
                <p className="text-xs font-medium text-[#7BA9FF]">
                  Total calendar contributions (2026)
                </p>
                <p className="mt-4 font-display text-[clamp(2.8rem,6.5vw,5.2rem)] font-bold leading-none text-[#F2F6FF]">
                  <AnimatedNumber
                    metric={report.ownerContributions.calendarTotalContributions}
                    reducedMotion={reducedMotion}
                    durationMs={850}
                  />
                </p>
                <p className="mt-4 text-xs leading-relaxed text-[#8FA3C4]">
                  {report.ownerContributions.calendarTotalContributions.source}
                  {report.ownerContributions.totalRestrictedContributionsExcluded
                    ? ' · Restricted private totals excluded'
                    : ''}
                </p>
              </div>
            </div>

            {/* Quiet hairline summary strip */}
            <div className="grid gap-8 border-t border-white/[0.08] pt-8 sm:grid-cols-3">
              <div>
                <p className="text-xs text-[#7F94B8]">Active days recorded</p>
                <p className="mt-2 font-display text-3xl font-bold text-[#F2F6FF] sm:text-4xl">
                  <AnimatedNumber
                    value={
                      insights && insights.calendarDaysCount > 0 ? insights.activeDaysCount : null
                    }
                    reducedMotion={reducedMotion}
                  />
                </p>
              </div>
              <div>
                <p className="text-xs text-[#7F94B8]">Calendar days verified</p>
                <p className="mt-2 font-display text-3xl font-bold text-[#F2F6FF] sm:text-4xl">
                  <AnimatedNumber
                    metric={report.ownerContributions.contributionCalendarDays}
                    reducedMotion={reducedMotion}
                  />
                </p>
              </div>
              <div>
                <p className="text-xs text-[#7F94B8]">Average per active day</p>
                <p className="mt-2 font-mono text-3xl font-bold text-[#F2F6FF] tabular-nums sm:text-4xl">
                  {insights && insights.averagePerActiveDay !== null ? (
                    insights.averagePerActiveDay
                  ) : (
                    <span className="text-lg font-medium text-[#7F94B8]">Unavailable</span>
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </StorySceneFrame>

      {/* Scene 03 — Consistency */}
      <StorySceneFrame
        chapter={STORY_CHAPTERS[2]}
        isActive={activeScene === 2}
        isRevealed={Boolean(revealedScenes[2])}
        accentPosition="left"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#7BA9FF]">Chapter 03 · Contribution Rhythm</p>
          <h2
            id="story-scene-consistency-heading"
            className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] text-balance sm:text-5xl"
          >
            Consistency
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#9BB0D1] sm:text-base">
            Every active square in your 2026 calendar heatmap reveals when momentum built, paused,
            and peaked.
          </p>
        </div>

        {!report ? (
          <StoryDataPrompt
            connected={connected}
            onJumpToConnect={onJumpToConnect}
            sceneName="Consistency"
          />
        ) : (
          <div className="mt-10 space-y-10">
            <div className="grid gap-8 border-b border-white/[0.08] pb-8 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-[#7F94B8]">Longest 2026 streak</p>
                <p className="mt-2 font-display text-3xl font-bold text-[#F2F6FF] sm:text-4xl">
                  {insights && insights.calendarDaysCount > 0 ? (
                    <>
                      <AnimatedNumber
                        value={insights.longestStreak2026}
                        reducedMotion={reducedMotion}
                      />
                      <span className="ml-1.5 font-sans text-sm font-normal text-[#7F94B8]">
                        days
                      </span>
                    </>
                  ) : (
                    <span className="font-mono text-lg font-medium text-[#7F94B8]">Unavailable</span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#7F94B8]">Peak month (UTC)</p>
                <p className="mt-2 font-display text-3xl font-bold text-[#F2F6FF] sm:text-4xl">
                  {insights?.busiestMonth ? (
                    insights.busiestMonth.label
                  ) : (
                    <span className="font-mono text-lg font-medium text-[#7F94B8]">Unavailable</span>
                  )}
                </p>
                {insights?.busiestMonth ? (
                  <p className="mt-1 font-mono text-xs text-[#7BA9FF] tabular-nums">
                    {insights.busiestMonth.count} contributions
                  </p>
                ) : null}
              </div>
              <div>
                <p className="text-xs text-[#7F94B8]">Most active weekday</p>
                <p className="mt-2 font-display text-3xl font-bold text-[#F2F6FF] sm:text-4xl">
                  {insights?.mostActiveWeekday ? (
                    insights.mostActiveWeekday.label
                  ) : (
                    <span className="font-mono text-lg font-medium text-[#7F94B8]">Unavailable</span>
                  )}
                </p>
                {insights?.mostActiveWeekday ? (
                  <p className="mt-1 font-mono text-xs text-[#7BA9FF] tabular-nums">
                    {insights.mostActiveWeekday.count} contributions
                  </p>
                ) : null}
              </div>
              <div>
                <p className="text-xs text-[#7F94B8]">Peak single day</p>
                <p className="mt-2 font-display text-3xl font-bold text-[#F2F6FF] sm:text-4xl">
                  {insights && insights.topActiveDays.length > 0 ? (
                    <AnimatedNumber
                      value={insights.topActiveDays[0].count}
                      reducedMotion={reducedMotion}
                    />
                  ) : (
                    <span className="font-mono text-lg font-medium text-[#7F94B8]">Unavailable</span>
                  )}
                </p>
                {insights && insights.topActiveDays.length > 0 ? (
                  <p className="mt-1 font-mono text-xs text-[#9BB0D1] tabular-nums">
                    {formatUtcDateLabel(insights.topActiveDays[0].date)}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="quorum-glass-panel rounded-2xl p-5 sm:p-8">
              <ContributionHeatmap
                days={report.ownerContributions.calendarDays}
                totalMetric={report.ownerContributions.calendarTotalContributions}
              />
            </div>

            {insights && insights.calendarDaysCount > 0 && (
              <div className="grid gap-10 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <p className="text-xs font-medium text-[#7BA9FF]">Monthly cadence (2026 UTC)</p>
                  <div className="mt-5 grid h-36 grid-cols-12 items-end gap-1.5 sm:gap-2">
                    {insights.monthlyBuckets.map((bucket) => {
                      const ratio =
                        insights.maxMonthlyCount > 0
                          ? Math.max(bucket.count > 0 ? 0.08 : 0.02, bucket.count / insights.maxMonthlyCount)
                          : 0.02;
                      return (
                        <div
                          key={bucket.label}
                          className="flex h-full flex-col items-center justify-end gap-1.5"
                        >
                          <div
                            title={`${bucket.label} 2026: ${bucket.count} contributions`}
                            className={`h-full w-full origin-bottom rounded-t-[3px] transition-transform duration-500 ease-out ${
                              bucket.count > 0
                                ? 'bg-gradient-to-t from-[#1342C6] to-[#6BA4FF]'
                                : 'bg-white/[0.06]'
                            }`}
                            style={{ transform: `scaleY(${revealedScenes[2] ? ratio : 0.04})` }}
                          />
                          <span className="text-[10px] text-[#7F94B8]">
                            {bucket.label.slice(0, 1)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-3">
                  <p className="text-xs font-medium text-[#7BA9FF]">Weekday rhythm (UTC)</p>
                  <div className="mt-5 space-y-2">
                    {insights.weekdayDistribution.map((wd) => {
                      const ratio =
                        insights.maxWeekdayCount > 0 ? wd.count / insights.maxWeekdayCount : 0;
                      return (
                        <div key={wd.label} className="flex items-center gap-2.5 text-xs">
                          <span className="w-7 shrink-0 text-[#9BB0D1]">{wd.label}</span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                            <div
                              className="h-full origin-left rounded-full bg-gradient-to-r from-[#1D5BFF] to-[#78B2FF] transition-transform duration-500 ease-out"
                              style={{ transform: `scaleX(${revealedScenes[2] ? ratio : 0})` }}
                            />
                          </div>
                          <span className="w-8 shrink-0 text-right font-mono text-[11px] text-[#DCE7FA] tabular-nums">
                            {wd.count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-4">
                  <p className="text-xs font-medium text-[#7BA9FF]">Most active days in 2026</p>
                  {insights.topActiveDays.length === 0 ? (
                    <p className="mt-4 text-sm text-[#7F94B8]">
                      No active contribution days recorded inside 2026.
                    </p>
                  ) : (
                    <ul className="mt-4 divide-y divide-white/[0.07]">
                      {insights.topActiveDays.map((day) => (
                        <li
                          key={day.date}
                          className="flex items-center justify-between py-2.5 text-xs tabular-nums sm:text-sm"
                        >
                          <span className="text-[#DCE7FA]">{formatUtcDateLabel(day.date)}</span>
                          <span className="font-mono font-medium text-[#7BA9FF]">
                            {day.count}{' '}
                            <span className="font-sans text-xs text-[#7F94B8]">
                              {day.count === 1 ? 'contribution' : 'contributions'}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </StorySceneFrame>

      {/* Scene 04 — Pull Request Journey */}
      <StorySceneFrame
        chapter={STORY_CHAPTERS[3]}
        isActive={activeScene === 3}
        isRevealed={Boolean(revealedScenes[3])}
        accentPosition="right"
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#7BA9FF]">
              Chapter 04 · Linked to 3D Cube Layer 2
            </p>
            <h2
              id="story-scene-pull-requests-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] text-balance sm:text-5xl"
            >
              Pull request journey
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#9BB0D1] sm:text-base">
              Verified pull requests opened, merged, and reviewed during 2026, kept distinct from
              external contributions to your repositories.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onFocusLayer(1);
              onBackToHero();
            }}
            className="inline-flex min-h-[40px] w-fit shrink-0 cursor-pointer items-center gap-2 rounded-md border border-[#4F8BFF]/40 bg-[#0A1733] px-4 py-2 text-xs font-medium text-[#DCE7FA] whitespace-nowrap transition-colors hover:border-[#7FB2FF]/70 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
          >
            <Layers className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
            Inspect Layer 2 in 3D
          </button>
        </div>

        {!report ? (
          <StoryDataPrompt
            connected={connected}
            onJumpToConnect={onJumpToConnect}
            sceneName="Pull Request Journey"
          />
        ) : (
          <div className="mt-12 space-y-10">
            <div className="grid gap-6 sm:grid-cols-3">
              <div className="quorum-glass-card rounded-2xl p-6 sm:p-8">
                <p className="text-xs text-[#7F94B8]">Pull requests opened</p>
                <p className="mt-3 font-display text-4xl font-bold text-[#F2F6FF] sm:text-5xl">
                  <AnimatedNumber
                    metric={report.ownerContributions.pullRequestsOpened}
                    reducedMotion={reducedMotion}
                  />
                </p>
                <p className="mt-3 text-xs text-[#7F94B8]">
                  {report.ownerContributions.pullRequestsOpened.source}
                </p>
              </div>
              <div className="quorum-glass-card rounded-2xl p-6 sm:p-8">
                <p className="text-xs text-[#7F94B8]">Pull requests merged</p>
                <p className="mt-3 font-display text-4xl font-bold text-[#F2F6FF] sm:text-5xl">
                  <AnimatedNumber
                    metric={report.ownerContributions.pullRequestsMerged}
                    reducedMotion={reducedMotion}
                  />
                </p>
                <p className="mt-3 text-xs text-[#7F94B8]">
                  {report.ownerContributions.pullRequestsMerged.source}
                </p>
              </div>
              <div className="quorum-glass-card rounded-2xl p-6 sm:p-8">
                <p className="text-xs text-[#7F94B8]">Code reviews submitted</p>
                <p className="mt-3 font-display text-4xl font-bold text-[#F2F6FF] sm:text-5xl">
                  <AnimatedNumber
                    metric={report.ownerContributions.codeReviewsSubmitted}
                    reducedMotion={reducedMotion}
                  />
                </p>
                <p className="mt-3 text-xs text-[#7F94B8]">
                  {report.ownerContributions.codeReviewsSubmitted.source}
                </p>
              </div>
            </div>

            {insights && insights.prMergeRatePct !== null && (
              <div className="border-y border-white/[0.08] py-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-[#DCE7FA]">Verified 2026 merge ratio</span>
                  <span className="font-mono font-bold text-[#7BA9FF] tabular-nums">
                    {insights.prMergeRatePct}%
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className="h-full origin-left rounded-full bg-gradient-to-r from-[#1D5BFF] to-[#87B8FF] transition-transform duration-500 ease-out"
                    style={{
                      transform: `scaleX(${revealedScenes[3] ? insights.prMergeRatePct / 100 : 0})`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <p className="text-xs font-medium text-[#7BA9FF]">Recent 2026 pull requests</p>
                {report.ownerContributions.pullRequests.length === 0 ? (
                  <p className="mt-4 text-sm text-[#7F94B8]">
                    No pull request records returned for 2026 UTC.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {report.ownerContributions.pullRequests.slice(0, 6).map((pr) => (
                      <a
                        key={pr.id}
                        href={pr.url}
                        target="_blank"
                        rel="noreferrer"
                        className="quorum-glass-card group flex flex-col justify-between gap-3 rounded-xl p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="line-clamp-2 text-sm font-medium text-[#E8F0FF] group-hover:text-[#7BA9FF]">
                            {pr.title}
                          </span>
                          <ArrowUpRight
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#7F94B8] group-hover:text-[#7BA9FF]"
                            aria-hidden="true"
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7F94B8] tabular-nums">
                          <span className="truncate font-mono">{pr.repoFullName}</span>
                          <span className="font-mono shrink-0 text-[#9BB0D1]">
                            {pr.mergedAt
                              ? `Merged ${pr.mergedAt.slice(0, 10)}`
                              : pr.createdAt
                                ? `Opened ${pr.createdAt.slice(0, 10)}`
                                : '2026'}
                          </span>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="quorum-glass-panel flex flex-col justify-center rounded-xl p-6 lg:col-span-4">
                <p className="text-xs font-medium text-[#7BA9FF]">
                  External pull requests received
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#9BB0D1]">
                  Pull requests opened by other contributors on{' '}
                  <span className="font-mono text-[#E8F0FF]">{report.targetUsername}</span>&rsquo;s
                  public repositories are tracked separately to prevent double-counting.
                </p>
                <p className="mt-5 font-mono text-3xl font-bold text-[#F2F6FF] tabular-nums">
                  {formatTrackedMetricValue(
                    report.repositoryReceivedActivity.externalPullRequestsOpened,
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </StorySceneFrame>
    </>
  );
});
