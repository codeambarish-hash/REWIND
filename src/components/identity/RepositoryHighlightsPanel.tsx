import { memo } from 'react';
import { ExternalLink, FolderGit2, GitFork, Star } from 'lucide-react';
import type { RepositoryHighlight } from '../../utils/developerIdentity';

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

interface RepositoryHighlightsPanelProps {
  highlights: RepositoryHighlight[];
}

export const RepositoryHighlightsPanel = memo(function RepositoryHighlightsPanel({
  highlights,
}: RepositoryHighlightsPanelProps) {
  return (
    <div
      className="quorum-glass-panel rounded-xl p-6 sm:p-8"
      data-testid="repository-highlights-panel"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#7BA9FF]">
            <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />
            Repository Highlights
          </p>
          <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-[#F2F6FF] sm:text-2xl">
            Notable public repositories created in 2026
          </h3>
        </div>
        <p className="text-xs text-[#7F94B8]">
          Ordered by verified 2026 PR &amp; issue records · Stars &amp; forks are current snapshots
        </p>
      </div>

      {highlights.length === 0 ? (
        <div className="mt-6 border-t border-white/[0.08] pt-6 text-sm text-[#9BB0D1]">
          No public repositories with a 2026 UTC creation date were returned for this account.
        </div>
      ) : (
        <div
          className={`mt-6 grid gap-4 ${
            highlights.length === 2 || highlights.length === 4
              ? 'md:grid-cols-2'
              : 'md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {highlights.map((repo) => (
            <article
              key={repo.id}
              className="flex flex-col justify-between rounded-xl border border-white/[0.09] bg-[#060C1B]/80 p-5 transition-colors hover:border-[#4F8BFF]/40"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <a
                    href={repo.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group inline-flex min-w-0 items-center gap-1.5 font-display text-base font-bold text-[#F2F6FF] transition-colors hover:text-[#7BA9FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                  >
                    <span className="truncate">{repo.name}</span>
                    <ExternalLink
                      className="h-3.5 w-3.5 shrink-0 opacity-60 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </a>
                  <span className="shrink-0 font-mono text-[11px] text-[#7F94B8]">
                    {repo.isFork ? 'Fork' : 'Original'}
                  </span>
                </div>

                <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#A8BAD8]">
                  {repo.description || 'No description provided on GitHub.'}
                </p>

                <p className="mt-3 text-xs font-medium text-[#7BA9FF]">{repo.highlightReason}</p>
              </div>

              <div className="mt-5 space-y-2.5 border-t border-white/[0.08] pt-3.5 text-xs text-[#9FB3D4]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{repo.primaryLanguage ?? 'Language unlisted'}</span>
                  <span className="font-mono text-[11px] text-[#7F94B8] tabular-nums">
                    Created {repo.createdAt.slice(0, 10)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#8FA3C4] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3 w-3 text-[#7BA9FF]" aria-hidden="true" />
                    {repo.starsCurrentSnapshot !== null
                      ? NUMBER_FORMATTER.format(repo.starsCurrentSnapshot)
                      : 'Unavailable'}{' '}
                    <span className="text-[#6C82A6]">(current snapshot)</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <GitFork className="h-3 w-3 text-[#7BA9FF]" aria-hidden="true" />
                    {repo.forksCurrentSnapshot !== null
                      ? NUMBER_FORMATTER.format(repo.forksCurrentSnapshot)
                      : 'Unavailable'}{' '}
                    <span className="text-[#6C82A6]">(current snapshot)</span>
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
});
