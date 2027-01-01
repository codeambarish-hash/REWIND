import { memo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import type { TrackedMetric } from '../../server/githubTypes';
import { useGitHubRewind, type GitHubRewindState } from '../hooks/useGitHubRewind';
import { ContributionHeatmap } from './ContributionHeatmap';

function formatAvailabilityText(metric: TrackedMetric<number>): string {
  if (metric.availability === 'unavailable' || metric.value === null) {
    return 'Unavailable';
  }
  if (metric.availability === 'partial') {
    return `${metric.value} (partial)`;
  }
  return String(metric.value);
}

function MetricRow({
  label,
  metric,
}: {
  label: string;
  metric: TrackedMetric<number>;
}) {
  const isUnavailable = metric.availability === 'unavailable';
  const isPartial = metric.availability === 'partial';

  return (
    <div className="flex flex-col justify-between gap-2 border-t border-white/[0.08] py-4 sm:flex-row sm:items-baseline">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#E8F0FF]">{label}</p>
        <p className="mt-0.5 text-xs text-[#7F94B8]">
          {metric.source}
          {metric.note ? ` · ${metric.note}` : ''}
        </p>
      </div>
      <div className="flex shrink-0 items-baseline gap-2.5 sm:text-right">
        <span
          className={`font-mono text-sm font-medium tabular-nums ${
            isUnavailable
              ? 'text-[#7F94B8]'
              : isPartial
                ? 'text-[#89B4FF]'
                : 'text-[#F2F6FF]'
          }`}
        >
          {formatAvailabilityText(metric)}
        </span>
      </div>
    </div>
  );
}

interface GitHubConnectionPanelProps {
  rewindState?: GitHubRewindState;
}

export const GitHubConnectionPanel = memo(function GitHubConnectionPanel({
  rewindState,
}: GitHubConnectionPanelProps) {
  const localState = useGitHubRewind(!rewindState);
  const state = rewindState ?? localState;
  const {
    status,
    report,
    loadingStatus,
    connecting,
    collecting,
    disconnecting,
    error,
    handleConnect,
    handleDisconnect,
    handleCollect,
  } = state;
  const [copiedCallback, setCopiedCallback] = useState(false);

  const callbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback`
      : status?.callbackUrl || '/auth/callback';

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const connectionLabel = loadingStatus
    ? 'Checking status...'
    : !status
      ? 'Unavailable'
      : status.connected
        ? 'Connected'
        : !status.configured
          ? 'Setup required'
          : 'Not connected';

  return (
    <div
      id="github-connection"
      className="mt-14 border-y border-white/[0.08] py-10"
      data-testid="github-connection-panel"
      data-auth-state={
        loadingStatus
          ? 'loading'
          : status?.connected
            ? 'connected'
            : status?.configured
              ? 'disconnected'
              : 'unconfigured'
      }
    >
      {/* Clean unboxed Quorum metadata strip */}
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs font-medium text-[#7F94B8]">GitHub Account</p>
          <a
            href={`https://github.com/${status?.targetUsername || 'codeambarish-hash'}`}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 font-mono text-sm font-medium text-[#F2F6FF] transition-colors hover:text-[#7BA9FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
          >
            {status?.targetUsername || 'codeambarish-hash'}
            <ArrowUpRight className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
          </a>
        </div>

        <div>
          <p className="text-xs font-medium text-[#7F94B8]">Reporting Period</p>
          <p className="mt-2 text-sm font-medium text-[#F2F6FF] tabular-nums">
            Jan 1 – Dec 31, 2026 · UTC
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-[#7F94B8]">Connection Status</p>
          <p className="mt-2 text-sm font-medium text-[#F2F6FF]">
            {connectionLabel}
            {status?.connected && status.account ? (
              <span className="ml-2 font-mono text-xs text-[#7BA9FF]">
                @{status.account.login}
              </span>
            ) : null}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-[#7F94B8]">Permissions</p>
          <p className="mt-2 font-mono text-xs font-medium text-[#BFD4F7]">
            {status?.grantedScope || status?.requiredScope || 'read:user'} · read-only
          </p>
        </div>
      </div>

      {/* Action row */}
      <div className="mt-8 flex flex-wrap items-center gap-3.5">
        {!status?.connected ? (
          <button
            type="button"
            onClick={handleConnect}
            disabled={loadingStatus || connecting || !status?.configured}
            className="quorum-cta inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-6 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
          >
            {connecting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Authorizing...
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" aria-hidden="true" />
                Connect GitHub
              </>
            )}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={handleCollect}
              disabled={collecting}
              className="quorum-cta inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-6 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              {collecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Collecting 2026 Activity...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  {report ? 'Refresh 2026 Activity' : 'Collect 2026 Activity'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnecting || collecting}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.16] bg-[#091224] px-5 py-2.5 text-sm font-medium text-[#E6EEFF] transition-colors duration-150 hover:border-[#4F8BFF]/60 hover:bg-[#101E3A] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              <LogOut className="h-4 w-4 text-[#8FA3C4]" aria-hidden="true" />
              {disconnecting ? 'Disconnecting...' : 'Disconnect'}
            </button>
          </>
        )}

        <p className="text-xs text-[#7F94B8]">
          Tokens and client secrets stay strictly on the server inside an HttpOnly session.
        </p>
      </div>

      {/* Clear setup instructions when OAuth credentials are not configured yet */}
      {!loadingStatus && status && !status.configured && (
        <div
          role="status"
          className="mt-8 rounded-md border border-white/[0.1] bg-[#070E1E] p-5"
        >
          <p className="text-sm font-medium text-[#F2F6FF]">
            OAuth configuration required
          </p>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#9BB0D1]">
            Authentication is disabled until{' '}
            <span className="font-mono text-[#CFE0FF]">
              {status.missingEnvVars.join(' and ')}
            </span>{' '}
            are added in Settings &gt; Secrets. Register this exact callback URL in your GitHub
            OAuth App settings:
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <code className="rounded bg-[#03060E] px-3 py-1.5 font-mono text-xs text-[#9CC3FF] break-all">
              {callbackUrl}
            </code>
            <button
              type="button"
              onClick={handleCopyCallback}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded border border-white/[0.14] px-3 py-1 text-xs font-medium text-[#DCE7FA] transition-colors hover:border-[#4F8BFF]/60 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              {copiedCallback ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy URL
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Account mismatch transparency notice */}
      {status?.connected && status.account && !status.accountMatchesTarget && (
        <div
          role="status"
          className="mt-6 flex items-start gap-2.5 rounded-md border border-[#4F8BFF]/30 bg-[#0A1733]/70 p-4 text-xs leading-relaxed text-[#C7DCFF]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#7BA9FF]" aria-hidden="true" />
          <p>
            Connected as <span className="font-mono font-medium">@{status.account.login}</span>,
            which differs from target account{' '}
            <span className="font-mono font-medium">{status.targetUsername}</span>. Public 2026
            activity will still be collected for {status.targetUsername}.
          </p>
        </div>
      )}

      {/* Explicit error feedback */}
      {error && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-md border border-red-400/30 bg-red-950/30 p-4 text-xs leading-relaxed text-red-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      {/* Phase 2 Validated Collection Summary — no storytelling slides, strict source transparency */}
      {report && (
        <div className="mt-10 border-t border-white/[0.1] pt-8" data-testid="activity-validation-summary">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-baseline">
            <h3 className="font-display text-base font-semibold text-[#F2F6FF]">
              2026 Activity Collection Summary
            </h3>
            <p className="font-mono text-xs text-[#7F94B8] tabular-nums">
              Collected {new Date(report.collectedAtIso).toISOString().replace('T', ' ').slice(0, 19)} UTC
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9BB0D1] tabular-nums">
            <span>
              Dates strictly 2026 UTC: {report.validation.allDatesWithin2026 ? 'Verified' : 'Warning'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Out-of-range dropped: {report.validation.outOfRangeRecordsDropped}</span>
            <span aria-hidden="true">·</span>
            <span>Duplicates removed: {report.validation.duplicatesRemoved}</span>
            <span aria-hidden="true">·</span>
            <span>
              Pagination: {report.validation.paginationCompletedAll ? 'Complete' : 'Partial'}
            </span>
            {report.rateLimit.remaining !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  API rate remaining
                  {report.rateLimit.resource ? ` (${report.rateLimit.resource})` : ''}:{' '}
                  {report.rateLimit.remaining}
                  {report.rateLimit.limit !== null ? `/${report.rateLimit.limit}` : ''}
                </span>
              </>
            )}
          </div>

          {/* 2026 GitHub Contribution Heatmap */}
          <ContributionHeatmap
            days={report.ownerContributions.calendarDays}
            totalMetric={report.ownerContributions.calendarTotalContributions}
          />

          {/* Owner contributions */}
          <div className="mt-8">
            <p className="mb-2 text-xs font-medium text-[#7BA9FF]">
              Owner Contributions ({report.targetUsername})
            </p>
            <MetricRow label="Public commit contributions" metric={report.ownerContributions.commits} />
            <MetricRow label="Pull requests opened" metric={report.ownerContributions.pullRequestsOpened} />
            <MetricRow label="Pull requests merged" metric={report.ownerContributions.pullRequestsMerged} />
            <MetricRow label="Issues opened" metric={report.ownerContributions.issuesOpened} />
            <MetricRow label="Issues closed" metric={report.ownerContributions.issuesClosed} />
            <MetricRow label="Code reviews submitted" metric={report.ownerContributions.codeReviewsSubmitted} />
            <MetricRow
              label="Repositories created in 2026"
              metric={report.ownerContributions.repositoriesCreated}
            />
            <MetricRow
              label="Contribution calendar days (2026)"
              metric={report.ownerContributions.contributionCalendarDays}
            />
            <MetricRow
              label="Contribution calendar total (2026)"
              metric={report.ownerContributions.calendarTotalContributions}
            />
          </div>

          {/* Contributions received by owner's repositories (distinct from owner contributions) */}
          <div className="mt-8">
            <p className="mb-2 text-xs font-medium text-[#7BA9FF]">
              Contributions Received by Repositories (Excluded from Owner Totals)
            </p>
            <MetricRow
              label="External pull requests opened"
              metric={report.repositoryReceivedActivity.externalPullRequestsOpened}
            />
            <MetricRow
              label="External issues opened"
              metric={report.repositoryReceivedActivity.externalIssuesOpened}
            />
          </div>

          {/* Non-contribution events */}
          <div className="mt-8">
            <p className="mb-2 text-xs font-medium text-[#7BA9FF]">
              Non-Contribution Events (Excluded from Contributions)
            </p>
            <MetricRow
              label="Recent public non-contribution events"
              metric={report.nonContributionEvents.eventsCount}
            />
          </div>

          {(report.warnings.length > 0 || report.errors.length > 0) && (
            <div className="mt-6 space-y-2 border-t border-white/[0.08] pt-5 text-xs text-[#9BB0D1]">
              {report.warnings.map((w) => (
                <p key={w}>Note: {w}</p>
              ))}
              {report.errors.map((e) => (
                <p key={e} className="text-red-200">
                  Retrieval issue: {e}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
