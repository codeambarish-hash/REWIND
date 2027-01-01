import { memo, useMemo, useState } from 'react';
import { Code2, ExternalLink } from 'lucide-react';
import type { LanguageIdentity } from '../../utils/developerIdentity';

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

const BAR_COLORS = [
  '#3B82F6',
  '#60A5FA',
  '#2563EB',
  '#93C5FD',
  '#1D4ED8',
  '#BFDBFE',
  '#1E40AF',
  '#7DD3FC',
] as const;

interface LanguageIdentityPanelProps {
  languageIdentity: LanguageIdentity;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${NUMBER_FORMATTER.format(bytes)} B`;
}

export const LanguageIdentityPanel = memo(function LanguageIdentityPanel({
  languageIdentity,
}: LanguageIdentityPanelProps) {
  const [metricMode, setMetricMode] = useState<'bytes' | 'repos'>(() =>
    languageIdentity.hasByteBreakdown ? 'bytes' : 'repos',
  );
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);

  const effectiveMode =
    metricMode === 'bytes' && languageIdentity.hasByteBreakdown ? 'bytes' : 'repos';

  const visibleRepos = useMemo(() => {
    if (!selectedLanguage) return languageIdentity.repositoryBreakdown;
    return languageIdentity.repositoryBreakdown.filter(
      (repo) =>
        repo.primaryLanguage === selectedLanguage ||
        repo.breakdown.some((b) => b.language === selectedLanguage),
    );
  }, [languageIdentity.repositoryBreakdown, selectedLanguage]);

  const totalShareDenominator = useMemo(() => {
    if (effectiveMode === 'bytes') return languageIdentity.totalBytes;
    return languageIdentity.distribution.reduce((sum, entry) => sum + entry.repoCount, 0);
  }, [effectiveMode, languageIdentity.distribution, languageIdentity.totalBytes]);

  return (
    <div
      className="quorum-glass-panel rounded-xl p-6 sm:p-8"
      data-testid="language-identity-panel"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#7BA9FF]">
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            Programming Language Identity
          </p>
          <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-[#F2F6FF] sm:text-2xl">
            Languages inside your 2026 repositories
          </h3>
        </div>

        {languageIdentity.hasByteBreakdown && languageIdentity.distribution.length > 0 ? (
          <div
            role="group"
            aria-label="Language distribution metric"
            className="inline-flex self-start rounded-lg border border-white/[0.11] bg-[#070D1B]/90 p-1 sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setMetricMode('bytes')}
              aria-pressed={effectiveMode === 'bytes'}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                effectiveMode === 'bytes'
                  ? 'bg-[#1D5BFF] text-white'
                  : 'text-[#A8BAD8] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              Byte Share
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('repos')}
              aria-pressed={effectiveMode === 'repos'}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                effectiveMode === 'repos'
                  ? 'bg-[#1D5BFF] text-white'
                  : 'text-[#A8BAD8] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              Repo Count
            </button>
          </div>
        ) : null}
      </div>

      {languageIdentity.distribution.length === 0 ? (
        <div className="mt-6 border-t border-white/[0.08] pt-6 text-sm text-[#9BB0D1]">
          No programming languages were detected across public repositories created in 2026 UTC.
          Private repositories and commits to older repositories are not included in this view.
        </div>
      ) : (
        <>
          {/* Summary readout strip */}
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-white/[0.08] pt-5 sm:grid-cols-4">
            <div>
              <dt className="text-[11px] font-medium tracking-wide text-[#7F94B8]">Top Language</dt>
              <dd className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
                {languageIdentity.topLanguage ?? 'Unavailable'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium tracking-wide text-[#7F94B8]">
                Language Diversity
              </dt>
              <dd className="mt-1 font-mono text-lg font-bold text-[#F2F6FF] tabular-nums">
                {languageIdentity.languageDiversity}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium tracking-wide text-[#7F94B8]">
                Repos Analyzed
              </dt>
              <dd className="mt-1 font-mono text-lg font-bold text-[#F2F6FF] tabular-nums">
                {languageIdentity.totalReposAnalyzed}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium tracking-wide text-[#7F94B8]">
                Measurement Mode
              </dt>
              <dd className="mt-1 font-mono text-sm font-medium text-[#BFD4F7]">
                {languageIdentity.hasByteBreakdown ? 'REST /languages bytes' : 'Primary repo lang'}
              </dd>
            </div>
          </dl>

          {/* Segmented visual bar */}
          <div className="mt-6">
            <div
              className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]"
              role="img"
              aria-label={`Language distribution across ${languageIdentity.totalReposAnalyzed} repositories`}
            >
              {languageIdentity.distribution.map((entry, idx) => {
                const rawVal = effectiveMode === 'bytes' ? entry.bytes : entry.repoCount;
                const widthPct =
                  totalShareDenominator > 0 ? (rawVal / totalShareDenominator) * 100 : 0;
                const active = selectedLanguage === null || selectedLanguage === entry.language;
                return (
                  <button
                    key={entry.language}
                    type="button"
                    title={`${entry.language}: ${
                      effectiveMode === 'bytes' && entry.byteSharePct !== null
                        ? `${entry.byteSharePct}% (${formatBytes(entry.bytes)})`
                        : `${entry.repoCount} ${entry.repoCount === 1 ? 'repo' : 'repos'}`
                    }`}
                    onClick={() =>
                      setSelectedLanguage((prev) =>
                        prev === entry.language ? null : entry.language,
                      )
                    }
                    className="h-full cursor-pointer transition-opacity duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
                    style={{
                      width: `${Math.max(widthPct, 1)}%`,
                      backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                      opacity: active ? 1 : 0.25,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Interactive distribution rows & repository-level breakdown */}
          <div className="mt-7 grid gap-8 lg:grid-cols-12">
            {/* Left: Clickable language rows */}
            <div className="min-w-0 lg:col-span-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#8FA3C4]">
                  Select a language to filter repositories
                </p>
                {selectedLanguage ? (
                  <button
                    type="button"
                    onClick={() => setSelectedLanguage(null)}
                    className="cursor-pointer text-xs font-medium text-[#7BA9FF] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                  >
                    Clear filter
                  </button>
                ) : null}
              </div>

              <div className="mt-3 space-y-2">
                {languageIdentity.distribution.map((entry, idx) => {
                  const isSelected = selectedLanguage === entry.language;
                  const displayPct =
                    effectiveMode === 'bytes' && entry.byteSharePct !== null
                      ? entry.byteSharePct
                      : entry.repoSharePct;
                  const detail =
                    effectiveMode === 'bytes' && entry.bytes > 0
                      ? `${formatBytes(entry.bytes)} · ${entry.repoCount} ${entry.repoCount === 1 ? 'repo' : 'repos'}`
                      : `${entry.repoCount} ${entry.repoCount === 1 ? 'repo' : 'repos'}`;

                  return (
                    <button
                      key={entry.language}
                      type="button"
                      onClick={() =>
                        setSelectedLanguage((prev) =>
                          prev === entry.language ? null : entry.language,
                        )
                      }
                      aria-pressed={isSelected}
                      data-testid={`language-filter-${entry.language}`}
                      className={`w-full cursor-pointer rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                        isSelected
                          ? 'border-[#4F8BFF]/70 bg-[#102040]/90'
                          : 'border-white/[0.07] bg-white/[0.02] hover:border-white/[0.16] hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-[#E8F0FF]">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }}
                          />
                          <span className="truncate">{entry.language}</span>
                        </span>
                        <span className="shrink-0 font-mono text-xs text-[#BFD4F7] tabular-nums">
                          {displayPct}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(displayPct, 2))}%`,
                            backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                          }}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#8FA3C4] tabular-nums">{detail}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Repo-level breakdown */}
            <div className="min-w-0 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#8FA3C4]">
                  {selectedLanguage
                    ? `Repositories using ${selectedLanguage} (${visibleRepos.length})`
                    : `Repository-level breakdown (${visibleRepos.length})`}
                </p>
              </div>

              <div
                className="mt-3 divide-y divide-white/[0.07] rounded-lg border border-white/[0.08] bg-[#040916]/70"
                data-testid="language-repo-breakdown"
              >
                {visibleRepos.map((repo) => (
                  <div key={repo.id} className="px-4 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <a
                        href={repo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[#F2F6FF] transition-colors hover:text-[#7BA9FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                      >
                        <span className="truncate">{repo.name}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
                      </a>
                      <span className="shrink-0 font-mono text-[11px] text-[#7F94B8] tabular-nums">
                        {repo.totalBytes > 0
                          ? formatBytes(repo.totalBytes)
                          : repo.primaryLanguage ?? 'Unknown'}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9FB3D4]">
                      {repo.breakdown.map((item, idx) => (
                        <span key={item.language} className="inline-flex items-center gap-x-3">
                          {idx > 0 ? (
                            <span aria-hidden="true" className="text-[#4F688F]">
                              ·
                            </span>
                          ) : null}
                          <span className="tabular-nums">
                            {item.language}{' '}
                            <span className="font-mono text-[#7BA9FF]">
                              {repo.totalBytes > 0 ? `${item.pct}%` : 'primary'}
                            </span>
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      <p className="mt-6 border-t border-white/[0.08] pt-4 text-xs leading-relaxed text-[#7F94B8]">
        {languageIdentity.disclaimer}
      </p>
    </div>
  );
});
