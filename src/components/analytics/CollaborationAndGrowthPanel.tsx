import { memo } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { DeepAnalyticsReport } from '../../utils/deepAnalytics';

interface CollaborationAndGrowthPanelProps {
  analytics: DeepAnalyticsReport;
}

function fmt(val: number | null): string {
  return val === null ? 'Unavailable' : String(val);
}

const STATUS_STYLE: Record<'available' | 'partial' | 'unavailable', string> = {
  available: 'text-[#7BA9FF]',
  partial: 'text-[#E8C57B]',
  unavailable: 'text-[#8FA3C4]',
};

export const CollaborationAndGrowthPanel = memo(function CollaborationAndGrowthPanel({
  analytics,
}: CollaborationAndGrowthPanelProps) {
  const { collaboration, growthInsights, completeness } = analytics;

  const collabRows = [
    { label: 'PRs Opened', value: fmt(collaboration.pullRequestsOpened) },
    { label: 'PRs Merged', value: fmt(collaboration.pullRequestsMerged) },
    { label: 'Code Reviews Submitted', value: fmt(collaboration.pullRequestsReviewed) },
    { label: 'Issues Opened', value: fmt(collaboration.issuesOpened) },
    { label: 'Issues Closed', value: fmt(collaboration.issuesClosed) },
    { label: 'External PRs Authored', value: fmt(collaboration.externalPullRequestsAuthored) },
    { label: 'External Issues Authored', value: fmt(collaboration.externalIssuesAuthored) },
    { label: 'External Repos Contributed', value: fmt(collaboration.externalReposContributedCount) },
    { label: 'External PRs Received', value: fmt(collaboration.externalPullRequestsReceived) },
    { label: 'External Issues Received', value: fmt(collaboration.externalIssuesReceived) },
    {
      label: 'Public Org Breakdown',
      value:
        collaboration.publicOrgContributions.availability === 'unavailable'
          ? 'Unavailable'
          : fmt(collaboration.publicOrgContributions.value),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Row 1: Collaboration Intelligence + Developer Growth Insights */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-5">
          <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
            Collaboration Intelligence
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
            Reviews, Issues &amp; External Reach
          </h3>

          <dl className="mt-4 divide-y divide-white/[0.07] text-xs">
            {collabRows.map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-[#9FB3D4]">{row.label}</dt>
                <dd
                  className={`font-mono font-semibold tabular-nums ${
                    row.value === 'Unavailable' ? 'text-[#7F94B8]' : 'text-[#F2F6FF]'
                  }`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-3 text-[11px] leading-relaxed text-[#7F94B8]">
            {collaboration.publicOrgContributions.note}
          </p>
        </section>

        <section className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6 lg:col-span-7">
          <p className="text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
            Developer Growth Insights
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-[#F2F6FF]">
            Evidence-Backed Callouts
          </h3>

          {growthInsights.length === 0 ? (
            <p className="mt-4 text-xs text-[#9FB3D4]">
              No verified growth callouts are available inside the selected date range.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {growthInsights.map((item) => (
                <article
                  key={item.id}
                  className="min-w-0 rounded-lg border border-white/[0.07] bg-[#040916]/80 p-4"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#7BA9FF]">
                    {item.category}
                  </p>
                  <h4 className="mt-1 font-display text-sm font-bold text-[#F2F6FF]">
                    {item.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A8BAD8]">
                    {item.detail}
                  </p>
                  <p className="mt-2 font-mono text-[10px] text-[#7F94B8] tabular-nums">
                    {item.evidence}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Data Completeness & API Limitations */}
      <section
        aria-labelledby="data-completeness-heading"
        className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/90 p-5 sm:p-6"
        data-testid="data-completeness-panel"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#7BA9FF]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Data Completeness &amp; Transparency
            </p>
            <h3
              id="data-completeness-heading"
              className="mt-1 font-display text-xl font-bold text-[#F2F6FF]"
            >
              Source Coverage &amp; API Limitations
            </h3>
          </div>
          <div className="text-left sm:text-right">
            <p className="font-mono text-2xl font-bold text-[#F2F6FF] tabular-nums">
              {completeness.coveragePct}%
            </p>
            <p className="text-[11px] text-[#8FA3C4]">
              {completeness.availableCount} available · {completeness.partialCount} partial ·{' '}
              {completeness.unavailableCount} unavailable
            </p>
          </div>
        </div>

        <p className="mt-2 text-xs text-[#9FB3D4]">{completeness.coverageFormulaNote}</p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.1] text-[11px] font-medium text-[#7F94B8]">
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Source</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {completeness.categories.map((cat) => (
                <tr key={cat.id}>
                  <td className="py-2.5 pr-4 font-medium text-[#E8F0FF]">{cat.label}</td>
                  <td className={`py-2.5 pr-4 font-mono capitalize ${STATUS_STYLE[cat.availability]}`}>
                    {cat.availability}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[11px] text-[#9FB3D4]">{cat.source}</td>
                  <td className="py-2.5 text-[#8FA3C4]">{cat.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 border-t border-white/[0.08] pt-4 text-xs text-[#8FA3C4]">
          <p className="font-medium text-[#C2D4F2]">Known Limitations &amp; Snapshot Notes</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed">
            {completeness.limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-3 font-mono text-[11px] text-[#7F94B8]">
            Snapshot collected: {completeness.collectedAtIso}
          </p>
        </div>
      </section>
    </div>
  );
});
