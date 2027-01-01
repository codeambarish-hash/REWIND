import { memo } from 'react';
import { ExternalLink, GitFork, Star } from 'lucide-react';
import type { DeepAnalyticsReport } from '../../utils/deepAnalytics';

interface RepositoryIntelligencePanelProps {
  analytics: DeepAnalyticsReport;
}

const LANG_COLORS = [
  '#3B82F6',
  '#60A5FA',
  '#2563EB',
  '#93C5FD',
  '#1D4ED8',
  '#BFDBFE',
  '#7DD3FC',
] as const;

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${bytes} B`;
}

export const RepositoryIntelligencePanel = memo(function RepositoryIntelligencePanel({
  analytics,
}: RepositoryIntelligencePanelProps) {
  const ri = analytics.repositoryIntelligence;
  const maxCreation = ri.creationTimeline.reduce((m, b) => Math.max(m, b.count), 0);
  const maxRepoRecords = ri.mostActiveRepositories.reduce(
    (m, r) => Math.max(m, r.totalActivityRecords2026),
    0,
  );
  const distTotal = ri.activityDistribution.totalRecords;
  const createdPct =
    distTotal > 0 ? Math.round((ri.activityDistribution.created2026Records / distTotal) * 100) : 0;
  const olderPct = distTotal > 0 ? 100 - createdPct : 0;

  const langDenom = ri.languages.hasByteBreakdown
    ? ri.languages.totalBytes
    : ri.languages.distribution.reduce((s, e) => s + e.repoCount, 0);

  return (
    <div className="space-y-6" data-testid="repository-intelligence-panel">
      {/* Row 1: Created in 2026 vs Pre-2026 / Older Contributed Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
                Created in 2026 UTC
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
                New Public Repositories ({ri.createdIn2026.length})
              </h3>
            </div>
            <span className="font-mono text-xs text-[#8FA3C4] tabular-nums">
              {ri.activityDistribution.created2026Records} PR/issue records
            </span>
          </div>

          {ri.createdIn2026.length === 0 ? (
            <p className="mt-4 text-xs text-[#9FB3D4]">
              No public repositories created inside 2026 UTC were returned.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {ri.createdIn2026.slice(0, 6).map((repo) => (
                <li
                  key={repo.fullName}
                  className="min-w-0 rounded-lg border border-white/[0.07] bg-[#040916]/80 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <a
                      href={repo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-w-0 items-center gap-1.5 font-display text-sm font-bold text-[#F2F6FF] hover:text-[#7BA9FF]"
                    >
                      <span className="truncate">{repo.name}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                    </a>
                    <span className="shrink-0 font-mono text-[10px] text-[#7F94B8] tabular-nums">
                      {repo.createdAt ? repo.createdAt.slice(0, 10) : '2026'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#9FB3D4]">
                    {repo.description || 'No description provided on GitHub.'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7F94B8] tabular-nums">
                    <span>
                      {repo.primaryLanguage ?? 'Unlisted'} · {repo.prsIn2026} {repo.prsIn2026 === 1 ? 'PR' : 'PRs'} · {repo.issuesIn2026} {repo.issuesIn2026 === 1 ? 'issue' : 'issues'}
                    </span>
                    <span className="inline-flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3 text-[#7BA9FF]" aria-hidden="true" />
                        {repo.starsCurrentSnapshot ?? 'N/A'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <GitFork className="h-3 w-3 text-[#7BA9FF]" aria-hidden="true" />
                        {repo.forksCurrentSnapshot ?? 'N/A'}
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
                Pre-2026 &amp; External
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
                Contributed To in 2026 ({ri.olderContributedIn2026.length})
              </h3>
            </div>
            <span className="font-mono text-xs text-[#8FA3C4] tabular-nums">
              {ri.activityDistribution.olderOrExternalRecords} PR/issue records
            </span>
          </div>

          {ri.olderContributedIn2026.length === 0 ? (
            <p className="mt-4 text-xs text-[#9FB3D4]">
              No PR or issue records were found in pre-2026 or external repositories.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {ri.olderContributedIn2026.slice(0, 6).map((repo) => (
                <li
                  key={repo.fullName}
                  className="min-w-0 rounded-lg border border-white/[0.07] bg-[#040916]/80 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <a
                      href={repo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-w-0 items-center gap-1.5 font-display text-sm font-bold text-[#F2F6FF] hover:text-[#7BA9FF]"
                    >
                      <span className="truncate">{repo.fullName}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                    </a>
                    <span className="shrink-0 font-mono text-[10px] text-[#7BA9FF]">
                      Older / External
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#9FB3D4]">
                    {repo.description}
                  </p>
                  <p className="mt-2 text-[11px] text-[#7F94B8] tabular-nums">
                    {repo.prsIn2026} {repo.prsIn2026 === 1 ? 'PR' : 'PRs'} · {repo.issuesIn2026} {repo.issuesIn2026 === 1 ? 'issue' : 'issues'} verified in 2026 UTC
                  </p>
                </li>
              ))}
            </ul>
          )}

          {distTotal > 0 ? (
            <div className="mt-4 border-t border-white/[0.08] pt-3">
              <div className="flex justify-between text-[11px] text-[#8FA3C4] tabular-nums">
                <span>Created in 2026: {createdPct}%</span>
                <span>Older / External: {olderPct}%</span>
              </div>
              <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <span style={{ width: `${createdPct}%` }} className="bg-[#1D5BFF]" />
                <span style={{ width: `${olderPct}%` }} className="bg-[#7BA9FF]" />
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Row 2: Most Active Comparison | Creation Timeline | Language Diversity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-5">
          <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
            Activity Comparison
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
            Most Active Repositories
          </h3>
          {ri.mostActiveRepositories.length === 0 ? (
            <p className="mt-4 text-xs text-[#9FB3D4]">
              No repository-attributed PR or issue activity recorded in 2026 UTC.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {ri.mostActiveRepositories.slice(0, 6).map((repo) => {
                const pct =
                  maxRepoRecords > 0
                    ? Math.max(6, (repo.totalActivityRecords2026 / maxRepoRecords) * 100)
                    : 0;
                return (
                  <div key={repo.fullName} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-[#E8F0FF]">
                        {repo.name}{' '}
                        <span className="text-[10px] text-[#7F94B8]">
                          ({repo.origin === 'created-2026' ? 'Created 2026' : 'Older / External'})
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[#BFD4F7] tabular-nums">
                        {repo.totalActivityRecords2026}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full ${
                          repo.origin === 'created-2026' ? 'bg-[#1D5BFF]' : 'bg-[#6BA4FF]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-4">
          <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
            Project Launches
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
            Creation Timeline (Jan–Dec)
          </h3>
          <div className="mt-5 grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {ri.creationTimeline.map((b) => {
              const hPct = maxCreation > 0 && b.count > 0 ? Math.max(16, (b.count / maxCreation) * 100) : 4;
              return (
                <div key={b.label} className="flex flex-col items-center">
                  <span className="mb-1 font-mono text-[10px] text-[#9FB3D4] tabular-nums">
                    {b.count}
                  </span>
                  <div className="flex h-20 w-full items-end rounded bg-white/[0.03] p-0.5">
                    <span
                      className={`block w-full rounded-sm ${
                        b.count > 0 ? 'bg-[#4F8BFF]' : 'bg-white/[0.08]'
                      }`}
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                  <span className="mt-1 text-[9px] text-[#7F94B8]">{b.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-3">
          <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
            Language Diversity
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
            {ri.languageDiversity} {ri.languageDiversity === 1 ? 'Language' : 'Languages'}
          </h3>
          {ri.languages.distribution.length === 0 ? (
            <p className="mt-4 text-xs text-[#9FB3D4]">
              No languages detected inside public 2026 repositories.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                {ri.languages.distribution.map((e, idx) => {
                  const val = ri.languages.hasByteBreakdown ? e.bytes : e.repoCount;
                  const pct = langDenom > 0 ? (val / langDenom) * 100 : 0;
                  return (
                    <span
                      key={e.language}
                      style={{
                        width: `${Math.max(2, pct)}%`,
                        backgroundColor: LANG_COLORS[idx % LANG_COLORS.length],
                      }}
                    />
                  );
                })}
              </div>
              <ul className="space-y-1.5 text-xs">
                {ri.languages.distribution.slice(0, 5).map((e, idx) => (
                  <li key={e.language} className="flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[#DCE7FA]">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: LANG_COLORS[idx % LANG_COLORS.length] }}
                      />
                      <span className="truncate">{e.language}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[#9FB3D4] tabular-nums">
                      {ri.languages.hasByteBreakdown && e.byteSharePct !== null
                        ? `${e.byteSharePct}% (${formatBytes(e.bytes)})`
                        : `${e.repoSharePct}%`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
});
