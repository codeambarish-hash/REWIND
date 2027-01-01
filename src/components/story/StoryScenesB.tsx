import { memo } from 'react';
import { ArrowUpRight, Layers, RotateCcw } from 'lucide-react';
import type { GitHubAccountInfo, GitHubActivityReport } from '../../../server/githubTypes';
import type { SlabIndex } from '../../scene/cubeMath';
import {
  formatTrackedMetricValue,
  type CodingPersonality,
  type RewindInsights,
} from '../../utils/rewindInsights';
import { AnimatedNumber } from '../AnimatedNumber';
import { STORY_CHAPTERS } from './storyChapters';
import { StoryDataPrompt } from './StoryDataPrompt';
import { StorySceneFrame } from './StorySceneFrame';

interface StoryScenesBProps {
  report: GitHubActivityReport | null;
  insights: RewindInsights | null;
  personality: CodingPersonality | null;
  connected: boolean;
  connectedAccount: GitHubAccountInfo | null;
  activeScene: number;
  revealedScenes: Record<number, boolean>;
  onFocusLayer: (layer: SlabIndex | null) => void;
  onJumpToConnect: () => void;
  onReplay: () => void;
  onBackToHero: () => void;
  reducedMotion: boolean;
}

export const StoryScenesB = memo(function StoryScenesB({
  report,
  insights,
  personality,
  connected,
  connectedAccount,
  activeScene,
  revealedScenes,
  onFocusLayer,
  onJumpToConnect,
  onReplay,
  onBackToHero,
  reducedMotion,
}: StoryScenesBProps) {
  const displayLogin = report?.connectedUsername || connectedAccount?.login || 'codeambarish-hash';
  const avatarUrl = connectedAccount?.avatarUrl || null;

  return (
    <>
      {/* Scene 05 — Issue Explorer */}
      <StorySceneFrame
        chapter={STORY_CHAPTERS[4]}
        isActive={activeScene === 4}
        isRevealed={Boolean(revealedScenes[4])}
        accentPosition="left"
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#7BA9FF]">
              Chapter 05 · Linked to 3D Cube Layer 3
            </p>
            <h2
              id="story-scene-issues-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] text-balance sm:text-5xl"
            >
              Issue explorer
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#9BB0D1] sm:text-base">
              Problems surfaced, scoped, and resolved across 2026 UTC, separated from external
              issues opened on your public repositories.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onFocusLayer(0);
              onBackToHero();
            }}
            className="inline-flex min-h-[40px] w-fit shrink-0 cursor-pointer items-center gap-2 rounded-md border border-[#4F8BFF]/40 bg-[#0A1733] px-4 py-2 text-xs font-medium text-[#DCE7FA] whitespace-nowrap transition-colors hover:border-[#7FB2FF]/70 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
          >
            <Layers className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
            Inspect Layer 3 in 3D
          </button>
        </div>

        {!report ? (
          <StoryDataPrompt
            connected={connected}
            onJumpToConnect={onJumpToConnect}
            sceneName="Issue Explorer"
          />
        ) : (
          <div className="mt-12 space-y-10">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="quorum-glass-card rounded-2xl p-7 sm:p-9">
                <p className="text-xs text-[#7F94B8]">Issues opened</p>
                <p className="mt-3 font-display text-4xl font-bold text-[#F2F6FF] sm:text-5xl">
                  <AnimatedNumber
                    metric={report.ownerContributions.issuesOpened}
                    reducedMotion={reducedMotion}
                  />
                </p>
                <p className="mt-3 text-xs text-[#7F94B8]">
                  {report.ownerContributions.issuesOpened.source}
                </p>
              </div>
              <div className="quorum-glass-card rounded-2xl p-7 sm:p-9">
                <p className="text-xs text-[#7F94B8]">Issues closed</p>
                <p className="mt-3 font-display text-4xl font-bold text-[#F2F6FF] sm:text-5xl">
                  <AnimatedNumber
                    metric={report.ownerContributions.issuesClosed}
                    reducedMotion={reducedMotion}
                  />
                </p>
                <p className="mt-3 text-xs text-[#7F94B8]">
                  {report.ownerContributions.issuesClosed.source}
                </p>
              </div>
              <div className="quorum-glass-panel flex flex-col justify-center rounded-2xl p-7 sm:p-9 sm:col-span-2 lg:col-span-1">
                <p className="text-xs text-[#7BA9FF]">External issues received</p>
                <p className="mt-3 font-mono text-3xl font-bold text-[#F2F6FF] tabular-nums sm:text-4xl">
                  {formatTrackedMetricValue(report.repositoryReceivedActivity.externalIssuesOpened)}
                </p>
                <p className="mt-2 text-xs text-[#7F94B8]">
                  Opened by others on public repositories (excluded from owner totals)
                </p>
              </div>
            </div>

            {insights && insights.issueCloseRatePct !== null && (
              <div className="border-y border-white/[0.08] py-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-[#DCE7FA]">
                    Verified 2026 issue resolution ratio
                  </span>
                  <span className="font-mono font-bold text-[#7BA9FF] tabular-nums">
                    {insights.issueCloseRatePct}%
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className="h-full origin-left rounded-full bg-gradient-to-r from-[#1D5BFF] to-[#87B8FF] transition-transform duration-500 ease-out"
                    style={{
                      transform: `scaleX(${revealedScenes[4] ? insights.issueCloseRatePct / 100 : 0})`,
                    }}
                  />
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-medium text-[#7BA9FF]">Recent 2026 issue records</p>
              {report.ownerContributions.issues.length === 0 ? (
                <p className="mt-4 text-sm text-[#7F94B8]">
                  No owner-authored issue records were returned for 2026 UTC.
                </p>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {report.ownerContributions.issues.slice(0, 6).map((issue) => (
                    <a
                      key={issue.id}
                      href={issue.url}
                      target="_blank"
                      rel="noreferrer"
                      className="quorum-glass-card group flex flex-col justify-between gap-3 rounded-xl p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="line-clamp-2 text-sm font-medium text-[#E8F0FF] group-hover:text-[#7BA9FF]">
                          {issue.title}
                        </span>
                        <ArrowUpRight
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#7F94B8] group-hover:text-[#7BA9FF]"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7F94B8] tabular-nums">
                        <span className="truncate font-mono">{issue.repoFullName}</span>
                        <span className="font-mono shrink-0 text-[#9BB0D1]">
                          {issue.closedAt
                            ? `Closed ${issue.closedAt.slice(0, 10)}`
                            : issue.createdAt
                              ? `Opened ${issue.createdAt.slice(0, 10)}`
                              : '2026'}
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </StorySceneFrame>

      {/* Scene 06 — Repository Journey */}
      <StorySceneFrame
        chapter={STORY_CHAPTERS[5]}
        isActive={activeScene === 5}
        isRevealed={Boolean(revealedScenes[5])}
        accentPosition="right"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#7BA9FF]">Chapter 06 · Projects Launched</p>
          <h2
            id="story-scene-repositories-heading"
            className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] text-balance sm:text-5xl"
          >
            Repository journey
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#9BB0D1] sm:text-base">
            New repositories initialized strictly within January 1 – December 31, 2026 (UTC) and
            their verified primary languages.
          </p>
        </div>

        {!report ? (
          <StoryDataPrompt
            connected={connected}
            onJumpToConnect={onJumpToConnect}
            sceneName="Repository Journey"
          />
        ) : (
          <div className="mt-12 space-y-10">
            <div className="grid gap-8 border-b border-white/[0.08] pb-8 sm:grid-cols-3">
              <div>
                <p className="text-xs text-[#7F94B8]">Repositories created (2026)</p>
                <p className="mt-2 font-display text-4xl font-bold text-[#F2F6FF] sm:text-5xl">
                  <AnimatedNumber
                    metric={report.ownerContributions.repositoriesCreated}
                    reducedMotion={reducedMotion}
                  />
                </p>
              </div>
              <div>
                <p className="text-xs text-[#7F94B8]">Original projects</p>
                <p className="mt-2 font-display text-4xl font-bold text-[#F2F6FF] sm:text-5xl">
                  {insights ? (
                    <AnimatedNumber
                      value={insights.originalReposCount}
                      reducedMotion={reducedMotion}
                    />
                  ) : (
                    <span className="font-mono text-lg font-medium text-[#7F94B8]">Unavailable</span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#7F94B8]">Forked repositories</p>
                <p className="mt-2 font-display text-4xl font-bold text-[#F2F6FF] sm:text-5xl">
                  {insights ? (
                    <AnimatedNumber
                      value={insights.forkedReposCount}
                      reducedMotion={reducedMotion}
                    />
                  ) : (
                    <span className="font-mono text-lg font-medium text-[#7F94B8]">Unavailable</span>
                  )}
                </p>
              </div>
            </div>

            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="text-xs font-medium text-[#7BA9FF]">
                  Verified 2026 repositories
                </p>
                {insights && insights.recentRepos2026.length === 0 ? (
                  <p className="mt-4 text-sm text-[#7F94B8]">
                    No public repositories were created inside 2026 UTC.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {insights?.recentRepos2026.slice(0, 8).map((repo) => (
                      <a
                        key={repo.id}
                        href={repo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="quorum-glass-card group flex flex-col justify-between gap-3 rounded-xl p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="truncate font-mono text-sm font-medium text-[#E8F0FF] group-hover:text-[#7BA9FF]">
                            {repo.name}
                          </span>
                          <ArrowUpRight
                            className="h-4 w-4 shrink-0 text-[#7F94B8] group-hover:text-[#7BA9FF]"
                            aria-hidden="true"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#7F94B8] tabular-nums">
                          {repo.primaryLanguage ? (
                            <>
                              <span className="text-[#C7DCFF]">{repo.primaryLanguage}</span>
                              <span aria-hidden="true">·</span>
                            </>
                          ) : null}
                          <span>{repo.isFork ? 'Fork' : 'Original'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{repo.createdAt.slice(0, 10)}</span>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="quorum-glass-panel rounded-2xl p-6 sm:p-7 lg:col-span-5">
                <p className="text-xs font-medium text-[#7BA9FF]">
                  Primary languages among 2026 repositories
                </p>
                {insights && insights.topLanguages2026.length > 0 ? (
                  <ul className="mt-5 space-y-4">
                    {insights.topLanguages2026.map((lang) => {
                      const totalWithLang = insights.recentRepos2026.filter(
                        (r) => r.primaryLanguage,
                      ).length;
                      const ratio = totalWithLang > 0 ? lang.count / totalWithLang : 0;
                      const pct = Math.round(ratio * 100);
                      return (
                        <li key={lang.language}>
                          <div className="flex items-center justify-between text-xs sm:text-sm">
                            <span className="font-medium text-[#E8F0FF]">{lang.language}</span>
                            <span className="font-mono text-xs text-[#9BB0D1] tabular-nums">
                              {lang.count} {lang.count === 1 ? 'repo' : 'repos'} · {pct}%
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full origin-left rounded-full bg-gradient-to-r from-[#1D5BFF] to-[#78B2FF] transition-transform duration-500 ease-out"
                              style={{ transform: `scaleX(${revealedScenes[5] ? ratio : 0})` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-[#7F94B8]">
                    Primary language metadata unavailable for 2026-created repositories.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </StorySceneFrame>

      {/* Scene 07 — Your Coding Personality */}
      <StorySceneFrame
        chapter={STORY_CHAPTERS[6]}
        isActive={activeScene === 6}
        isRevealed={Boolean(revealedScenes[6])}
        accentPosition="center"
      >
        <div className="mx-auto max-w-4xl">
          <p className="text-xs font-medium text-[#7BA9FF]">
            Chapter 07 · Derived Exclusively From Verified 2026 Activity
          </p>

          {!report || !personality ? (
            <>
              <h2
                id="story-scene-personality-heading"
                className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] sm:text-5xl"
              >
                Your coding personality
              </h2>
              <StoryDataPrompt
                connected={connected}
                onJumpToConnect={onJumpToConnect}
                sceneName="Your Coding Personality"
              />
            </>
          ) : (
            <div className="mt-4 space-y-10">
              <div>
                <h2
                  id="story-scene-personality-heading"
                  className="quorum-headline text-[clamp(2.2rem,5.4vw,4.5rem)] font-extrabold text-[#F2F6FF]"
                >
                  <span className="quorum-year">{personality.archetype}</span>
                </h2>
                <p className="mt-4 max-w-2xl text-lg leading-relaxed text-[#DCE7FA] sm:text-2xl">
                  {personality.tagline}
                </p>
                <p className="mt-5 max-w-2xl text-sm leading-relaxed text-[#9BB0D1] sm:text-base">
                  {personality.narrative}
                </p>
              </div>

              {personality.traits.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {personality.traits.map((trait) => (
                    <div key={trait.label} className="quorum-glass-card rounded-xl p-5">
                      <p className="text-xs text-[#7F94B8]">{trait.label}</p>
                      <p className="mt-2 font-display text-2xl font-bold text-[#F2F6FF]">
                        {trait.value}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#9BB0D1]">
                        {trait.detail}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {personality.evidence.length > 0 && (
                <div className="border-t border-white/[0.08] pt-7">
                  <p className="text-xs font-medium text-[#7BA9FF]">Verified 2026 evidence</p>
                  <ul className="mt-4 grid gap-3 text-sm text-[#DCE7FA] sm:grid-cols-2">
                    {personality.evidence.map((line) => (
                      <li key={line} className="border-b border-white/[0.06] pb-3">
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-xs text-[#7F94B8]">
                No scores, global rankings, or external comparisons are generated. This profile
                reflects only your verified 2026 UTC record.
              </p>
            </div>
          )}
        </div>
      </StorySceneFrame>

      {/* Scene 08 — The Final Reveal */}
      <StorySceneFrame
        chapter={STORY_CHAPTERS[7]}
        isActive={activeScene === 7}
        isRevealed={Boolean(revealedScenes[7])}
        accentPosition="center"
      >
        <div className="mx-auto max-w-5xl">
          <div className="text-center">
            <p className="text-xs font-medium text-[#7BA9FF]">
              Chapter 08 · The Final Reveal · Jan 1 – Dec 31, 2026 (UTC)
            </p>
            <h2
              id="story-scene-final-reveal-heading"
              className="quorum-headline mt-4 text-[clamp(2.2rem,5.8vw,4.8rem)] font-extrabold text-[#F2F6FF]"
            >
              <span>Your 2026, </span>
              <span className="quorum-year">verified</span>
            </h2>
          </div>

          {!report ? (
            <div className="mx-auto flex justify-center">
              <StoryDataPrompt
                connected={connected}
                onJumpToConnect={onJumpToConnect}
                sceneName="The Final Reveal"
              />
            </div>
          ) : (
            <div className="quorum-glass-panel mt-7 overflow-hidden rounded-2xl p-6 sm:p-8 lg:p-10">
              <div className="flex flex-col items-start justify-between gap-5 border-b border-white/[0.1] pb-6 sm:flex-row sm:items-center">
                <div className="flex items-center gap-4">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={`${displayLogin} GitHub avatar`}
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 rounded-full border border-[#4F8BFF]/45 object-cover"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex h-14 w-14 items-center justify-center rounded-full border border-[#4F8BFF]/40 bg-[#0A1733] font-display text-lg font-bold text-[#CBE0FF]"
                    >
                      {displayLogin.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="font-mono text-base font-medium text-[#F2F6FF]">
                      @{displayLogin}
                    </p>
                    <p className="mt-0.5 text-xs text-[#8FA3C4]">
                      GitHub Rewind · 2026 UTC Edition
                    </p>
                  </div>
                </div>

                {personality?.status === 'derived' ? (
                  <div className="sm:text-right">
                    <p className="text-xs text-[#7F94B8]">2026 profile</p>
                    <p className="mt-1 font-display text-lg font-bold text-[#CBE0FF] sm:text-xl">
                      {personality.archetype}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="grid gap-x-8 gap-y-6 py-7 sm:grid-cols-2 lg:grid-cols-4">
                <RevealMetric
                  label="Public commits"
                  value={formatTrackedMetricValue(report.ownerContributions.commits)}
                />
                <RevealMetric
                  label="Calendar total"
                  value={formatTrackedMetricValue(
                    report.ownerContributions.calendarTotalContributions,
                  )}
                />
                <RevealMetric
                  label="Pull requests opened"
                  value={formatTrackedMetricValue(report.ownerContributions.pullRequestsOpened)}
                />
                <RevealMetric
                  label="Pull requests merged"
                  value={formatTrackedMetricValue(report.ownerContributions.pullRequestsMerged)}
                />
                <RevealMetric
                  label="Code reviews submitted"
                  value={formatTrackedMetricValue(report.ownerContributions.codeReviewsSubmitted)}
                />
                <RevealMetric
                  label="Issues opened"
                  value={formatTrackedMetricValue(report.ownerContributions.issuesOpened)}
                />
                <RevealMetric
                  label="Issues closed"
                  value={formatTrackedMetricValue(report.ownerContributions.issuesClosed)}
                />
                <RevealMetric
                  label="Repositories created"
                  value={formatTrackedMetricValue(report.ownerContributions.repositoriesCreated)}
                />
              </div>

              {insights && (insights.busiestMonth || insights.longestStreak2026 > 0 || insights.topLanguages2026.length > 0) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/[0.1] pt-6 text-xs text-[#9BB0D1] sm:text-sm">
                  {insights.busiestMonth ? (
                    <span>
                      Peak month:{' '}
                      <strong className="font-semibold text-[#F2F6FF]">
                        {insights.busiestMonth.label} ({insights.busiestMonth.count})
                      </strong>
                    </span>
                  ) : null}
                  {insights.longestStreak2026 > 0 ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        Longest streak:{' '}
                        <strong className="font-semibold text-[#F2F6FF] tabular-nums">
                          {insights.longestStreak2026} days
                        </strong>
                      </span>
                    </>
                  ) : null}
                  {insights.topLanguages2026.length > 0 ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        Top language:{' '}
                        <strong className="font-semibold text-[#F2F6FF]">
                          {insights.topLanguages2026[0].language}
                        </strong>
                      </span>
                    </>
                  ) : null}
                </div>
              )}
            </div>
          )}

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={onReplay}
              className="quorum-cta inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-md px-7 py-3 text-sm font-semibold text-white whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Replay Experience
            </button>
            <button
              type="button"
              onClick={() => {
                onFocusLayer(null);
                onBackToHero();
              }}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.16] bg-[#081020] px-6 py-3 text-sm font-medium text-[#E6EEFF] whitespace-nowrap transition-colors hover:border-[#4F8BFF]/60 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              <Layers className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
              Return to 3D Cube
            </button>
          </div>
        </div>
      </StorySceneFrame>
    </>
  );
});

function RevealMetric({ label, value }: { label: string; value: string }) {
  const isUnavailable = value === 'Unavailable';
  return (
    <div>
      <p className="text-xs text-[#7F94B8]">{label}</p>
      <p
        className={`mt-2 tabular-nums ${
          isUnavailable
            ? 'font-mono text-base font-medium text-[#7F94B8]'
            : 'font-display text-3xl font-bold text-[#F2F6FF] sm:text-4xl'
        }`}
      >
        {value}
      </p>
    </div>
  );
}
