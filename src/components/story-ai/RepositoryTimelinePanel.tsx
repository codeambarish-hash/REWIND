import { memo, useState } from 'react';
import { ExternalLink, GitFork, Star } from 'lucide-react';
import type { RepoTimelineMilestone } from '../../utils/developerStoryEngine';

interface RepositoryTimelinePanelProps {
  timeline: RepoTimelineMilestone[];
}

export const RepositoryTimelinePanel = memo(function RepositoryTimelinePanel({
  timeline,
}: RepositoryTimelinePanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(() => timeline[0]?.id ?? null);

  const activeRepo =
    timeline.find((item) => item.id === selectedId) ?? timeline[0] ?? null;

  return (
    <div
      className="rounded-2xl border border-white/[0.09] bg-[#071024]/85 p-5 sm:p-7"
      data-testid="ai-repo-timeline"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
            Jan – Dec 2026 Chronology
          </p>
          <h3 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F2F6FF]">
            Repository Timeline
          </h3>
        </div>
        <p className="text-xs text-[#7F94B8]">
          Public repositories created in 2026 UTC · Stars &amp; forks are current snapshots
        </p>
      </div>

      {timeline.length === 0 ? (
        <div
          className="mt-6 rounded-xl border border-white/[0.08] bg-[#040916]/80 p-5 text-sm text-[#9FB3D4]"
          data-testid="ai-repo-timeline-empty"
        >
          No public repositories with a 2026 UTC creation timestamp were returned for this account.
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Interactive timeline track */}
          <ol className="min-w-0 space-y-2.5 lg:col-span-7">
            {timeline.map((repo) => {
              const selected = activeRepo?.id === repo.id;
              return (
                <li key={repo.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    data-testid={`timeline-repo-${repo.name}`}
                    onClick={() => setSelectedId(repo.id)}
                    className={`flex w-full min-w-0 cursor-pointer items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                      selected
                        ? 'border-[#4F8BFF]/70 bg-[#102249] text-[#F2F6FF]'
                        : 'border-white/[0.08] bg-[#040916]/80 text-[#BFD4F7] hover:border-white/[0.2] hover:bg-[#09152E]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-10 shrink-0 font-mono text-xs font-semibold text-[#7BA9FF]">
                        {repo.monthLabel}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-display text-sm font-bold text-[#F2F6FF]">
                          {repo.name}
                        </span>
                        <span className="block font-mono text-[11px] text-[#8FA3C4] tabular-nums">
                          {repo.createdAtDate}
                        </span>
                      </span>
                    </div>

                    <div className="shrink-0 text-right font-mono text-[11px] text-[#9FB3D4] tabular-nums">
                      <span className="block">{repo.primaryLanguage ?? 'Unlisted'}</span>
                      <span className="block text-[#7BA9FF]">
                        {repo.totalActivityRecords2026}{' '}
                        {repo.totalActivityRecords2026 === 1 ? 'record' : 'records'}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Selected repository detail panel */}
          {activeRepo ? (
            <div
              className="min-w-0 rounded-xl border border-[#4F8BFF]/30 bg-[#050C1C] p-5 lg:col-span-5"
              data-testid="ai-repo-timeline-detail"
            >
              <p className="font-mono text-[11px] text-[#7BA9FF]">
                {activeRepo.createdAtDate} UTC · {activeRepo.isFork ? 'Fork' : 'Original repository'}
              </p>
              <h4 className="mt-2 break-words font-display text-xl font-bold text-[#F2F6FF]">
                {activeRepo.name}
              </h4>
              <p className="mt-2.5 text-sm leading-relaxed text-[#BFD4F7]">
                {activeRepo.description || 'No description provided on GitHub.'}
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-4 text-xs">
                <div>
                  <dt className="text-[#8FA3C4]">Primary Language</dt>
                  <dd className="mt-1 font-mono font-semibold text-[#F2F6FF]">
                    {activeRepo.primaryLanguage ?? 'Unlisted'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#8FA3C4]">2026 PR / Issue Records</dt>
                  <dd className="mt-1 font-mono font-semibold text-[#F2F6FF] tabular-nums">
                    {activeRepo.prsIn2026} {activeRepo.prsIn2026 === 1 ? 'PR' : 'PRs'} ·{' '}
                    {activeRepo.issuesIn2026}{' '}
                    {activeRepo.issuesIn2026 === 1 ? 'issue' : 'issues'}
                  </dd>
                </div>
                <div>
                  <dt className="inline-flex items-center gap-1 text-[#8FA3C4]">
                    <Star className="h-3 w-3 text-[#7BA9FF]" aria-hidden="true" />
                    Stars (snapshot)
                  </dt>
                  <dd className="mt-1 font-mono font-semibold text-[#F2F6FF] tabular-nums">
                    {activeRepo.starsCurrentSnapshot ?? 'N/A'}
                  </dd>
                </div>
                <div>
                  <dt className="inline-flex items-center gap-1 text-[#8FA3C4]">
                    <GitFork className="h-3 w-3 text-[#7BA9FF]" aria-hidden="true" />
                    Forks (snapshot)
                  </dt>
                  <dd className="mt-1 font-mono font-semibold text-[#F2F6FF] tabular-nums">
                    {activeRepo.forksCurrentSnapshot ?? 'N/A'}
                  </dd>
                </div>
              </dl>

              <a
                href={activeRepo.url}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#7BA9FF] hover:text-[#B9D2FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
              >
                Open {activeRepo.fullName}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
});
