import { memo, useCallback, useMemo, useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import type { GitHubAccountInfo, GitHubActivityReport } from '../../../server/githubTypes';
import type { LanguageIdentity, PersonalityAnalysis } from '../../utils/developerIdentity';
import { formatTrackedMetricValue, type RewindInsights } from '../../utils/rewindInsights';

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

interface ShareableIdentityCardProps {
  profile: GitHubAccountInfo | null;
  report: GitHubActivityReport;
  insights: RewindInsights;
  personality: PersonalityAnalysis;
  languageIdentity: LanguageIdentity;
}

function getInitials(name: string | null, login: string): string {
  const source = (name || login || 'GH').trim();
  const parts = source.split(/[\s_-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function renderShareCardCanvas(params: {
  login: string;
  displayName: string | null;
  personalityTitle: string;
  personalityStatus: PersonalityAnalysis['status'];
  topLanguage: string;
  commitsText: string;
  calendarTotalText: string;
  prsOpenedText: string;
  reposCreatedText: string;
  activeDaysText: string;
  longestStreakText: string;
}): HTMLCanvasElement {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Deep obsidian background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#03060E');
  bg.addColorStop(0.55, '#060F24');
  bg.addColorStop(1, '#030713');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle cobalt radial glow
  const glow = ctx.createRadialGradient(width * 0.82, height * 0.22, 40, width * 0.82, height * 0.22, 520);
  glow.addColorStop(0, 'rgba(37, 99, 235, 0.34)');
  glow.addColorStop(0.5, 'rgba(29, 91, 255, 0.11)');
  glow.addColorStop(1, 'rgba(3, 6, 14, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Decorative subtle 3x3 cobalt cube emblem in top-right (Quorum motif)
  const gridOriginX = 965;
  const gridOriginY = 92;
  const cell = 38;
  const gap = 8;
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const alpha = 0.16 + ((row + col) % 3) * 0.12;
      drawRoundedRect(
        ctx,
        gridOriginX + col * (cell + gap),
        gridOriginY + row * (cell + gap),
        cell,
        cell,
        6,
      );
      ctx.fillStyle = `rgba(79, 139, 255, ${alpha.toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(191, 212, 247, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Outer glass card frame
  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 24);
  ctx.strokeStyle = 'rgba(191, 212, 247, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header metadata
  ctx.fillStyle = '#7BA9FF';
  ctx.font = '600 18px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('GITHUB REWIND 2026', 92, 114);

  ctx.fillStyle = '#8FA3C4';
  ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('JAN 1 – DEC 31, 2026 UTC', 92, 144);

  // CORS-safe initials monogram tile
  drawRoundedRect(ctx, 92, 186, 86, 86, 18);
  ctx.fillStyle = '#0C1A38';
  ctx.fill();
  ctx.strokeStyle = 'rgba(79, 139, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#E8F0FF';
  ctx.font = '700 32px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(getInitials(params.displayName, params.login), 135, 230);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Display name & handle
  ctx.fillStyle = '#F2F6FF';
  ctx.font = '700 42px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(params.displayName || `@${params.login}`, 202, 224);

  ctx.fillStyle = '#9FB3D4';
  ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`@${params.login}`, 202, 258);

  // Personality & Top Language row
  ctx.fillStyle = '#7F94B8';
  ctx.font = '600 14px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(
    params.personalityStatus === 'derived'
      ? 'DEVELOPER PERSONALITY'
      : 'DEVELOPER PERSONALITY STATUS',
    92,
    330,
  );
  ctx.fillStyle = '#F2F6FF';
  ctx.font = '700 34px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(params.personalityTitle, 92, 372);

  ctx.fillStyle = '#7F94B8';
  ctx.font = '600 14px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('TOP 2026 LANGUAGE', 780, 330);
  ctx.fillStyle = '#7BA9FF';
  ctx.font = '700 34px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(params.topLanguage, 780, 372);

  // Divider line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(92, 406);
  ctx.lineTo(width - 92, 406);
  ctx.stroke();

  // Verified 2026 stats grid
  const stats = [
    { label: 'COMMITS', value: params.commitsText },
    { label: 'CALENDAR TOTAL', value: params.calendarTotalText },
    { label: 'PRS OPENED', value: params.prsOpenedText },
    { label: 'REPOS CREATED', value: params.reposCreatedText },
  ];

  const colWidth = (width - 184) / 4;
  stats.forEach((stat, idx) => {
    const x = 92 + idx * colWidth;
    ctx.fillStyle = '#7F94B8';
    ctx.font = '600 13px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(stat.label, x, 448);

    ctx.fillStyle = stat.value === 'Unavailable' ? '#7F94B8' : '#F2F6FF';
    ctx.font =
      stat.value === 'Unavailable'
        ? '600 24px ui-monospace, SFMono-Regular, Menlo, monospace'
        : '700 38px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(stat.value, x, 494);
  });

  // Footer
  ctx.fillStyle = '#8FA3C4';
  ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `Active days: ${params.activeDaysText}  ·  Longest streak: ${params.longestStreakText}`,
    92,
    552,
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6C82A6';
  ctx.fillText('Verified public GitHub 2026 snapshot', width - 92, 552);
  ctx.textAlign = 'left';

  return canvas;
}

export const ShareableIdentityCard = memo(function ShareableIdentityCard({
  profile,
  report,
  insights,
  personality,
  languageIdentity,
}: ShareableIdentityCardProps) {
  const [feedback, setFeedback] = useState<'none' | 'downloaded' | 'copied' | 'shared' | 'error'>(
    'none',
  );
  const [isExporting, setIsExporting] = useState(false);

  const login = profile?.login ?? report.targetUsername;
  const displayName = profile?.name ?? null;
  const oc = report.ownerContributions;

  const commitsText = formatTrackedMetricValue(oc.commits);
  const calendarTotalText =
    oc.calendarTotalContributions.availability !== 'unavailable' &&
    oc.calendarTotalContributions.value !== null
      ? NUMBER_FORMATTER.format(oc.calendarTotalContributions.value)
      : insights.calendarDaysCount > 0
        ? NUMBER_FORMATTER.format(insights.calendarTotal)
        : 'Unavailable';
  const prsOpenedText = formatTrackedMetricValue(oc.pullRequestsOpened);
  const reposCreatedText = formatTrackedMetricValue(oc.repositoriesCreated);
  const activeDaysText =
    insights.calendarDaysCount > 0 ? NUMBER_FORMATTER.format(insights.activeDaysCount) : 'Unavailable';
  const longestStreakText =
    insights.calendarDaysCount > 0 ? `${insights.longestStreak2026}d` : 'Unavailable';
  const topLanguage = languageIdentity.topLanguage ?? 'Unavailable';

  const summaryText = useMemo(() => {
    const lines = [
      `GitHub Rewind 2026 — @${login}`,
      `Period: Jan 1 – Dec 31, 2026 (UTC)`,
      `Personality: ${personality.title}`,
      `Top Language (2026 repos): ${topLanguage}`,
      `Commits: ${commitsText} | Calendar Total: ${calendarTotalText} | PRs Opened: ${prsOpenedText} | Repos Created: ${reposCreatedText}`,
      `Active Days: ${activeDaysText} | Longest Streak: ${longestStreakText}`,
    ];
    return lines.join('\n');
  }, [
    activeDaysText,
    calendarTotalText,
    commitsText,
    login,
    longestStreakText,
    personality.title,
    prsOpenedText,
    reposCreatedText,
    topLanguage,
  ]);

  const showTransientFeedback = useCallback((state: typeof feedback) => {
    setFeedback(state);
    window.setTimeout(() => {
      setFeedback((current) => (current === state ? 'none' : current));
    }, 2800);
  }, []);

  const handleDownloadPng = useCallback(async () => {
    setIsExporting(true);
    try {
      const canvas = renderShareCardCanvas({
        login,
        displayName,
        personalityTitle: personality.title,
        personalityStatus: personality.status,
        topLanguage,
        commitsText,
        calendarTotalText,
        prsOpenedText,
        reposCreatedText,
        activeDaysText,
        longestStreakText,
      });
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((result) => resolve(result), 'image/png'),
      );
      if (!blob) {
        showTransientFeedback('error');
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `github-rewind-2026-${login.replace(/[^a-zA-Z0-9_-]/g, '')}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(objectUrl);
      showTransientFeedback('downloaded');
    } catch {
      showTransientFeedback('error');
    } finally {
      setIsExporting(false);
    }
  }, [
    activeDaysText,
    calendarTotalText,
    commitsText,
    displayName,
    login,
    longestStreakText,
    personality.status,
    personality.title,
    prsOpenedText,
    reposCreatedText,
    showTransientFeedback,
    topLanguage,
  ]);

  const handleCopySummary = useCallback(async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summaryText);
        showTransientFeedback('copied');
        return;
      }
      const textarea = document.createElement('textarea');
      textarea.value = summaryText;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showTransientFeedback('copied');
    } catch {
      showTransientFeedback('error');
    }
  }, [showTransientFeedback, summaryText]);

  const handleShare = useCallback(async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `GitHub Rewind 2026 — @${login}`,
          text: summaryText,
        });
        showTransientFeedback('shared');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    await handleCopySummary();
  }, [handleCopySummary, login, showTransientFeedback, summaryText]);

  return (
    <div
      className="quorum-glass-panel rounded-xl p-6 sm:p-8"
      data-testid="shareable-identity-card"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
            Shareable Developer Identity Card
          </p>
          <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-[#F2F6FF] sm:text-2xl">
            Export your verified 2026 card
          </h3>
          <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[#9BB0D1]">
            Generated locally in your browser using an HTML5 canvas (1200 × 630 PNG). No external
            image service is used and no session credentials are ever included.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isExporting}
            data-testid="download-identity-png"
            className="quorum-cta inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md px-5 py-2.5 text-xs font-semibold text-white whitespace-nowrap disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] sm:text-sm"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {isExporting ? 'Rendering PNG…' : 'Download PNG'}
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            data-testid="copy-identity-summary"
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.16] bg-[#091224] px-4 py-2.5 text-xs font-medium text-[#E6EEFF] whitespace-nowrap transition-colors hover:border-[#4F8BFF]/60 hover:bg-[#101E3A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] sm:text-sm"
          >
            {feedback === 'copied' ? (
              <Check className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
            )}
            {feedback === 'copied' ? 'Summary Copied' : 'Copy Summary'}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.16] bg-[#091224] px-4 py-2.5 text-xs font-medium text-[#E6EEFF] whitespace-nowrap transition-colors hover:border-[#4F8BFF]/60 hover:bg-[#101E3A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] sm:text-sm"
          >
            <Share2 className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
            Share
          </button>
        </div>
      </div>

      {feedback !== 'none' ? (
        <p
          role="status"
          aria-live="polite"
          className={`mt-3 text-xs font-medium ${
            feedback === 'error' ? 'text-[#FCA5A5]' : 'text-[#7BA9FF]'
          }`}
        >
          {feedback === 'downloaded'
            ? 'Saved 1200 × 630 PNG card locally.'
            : feedback === 'copied'
              ? 'Copied verified 2026 summary to clipboard.'
              : feedback === 'shared'
                ? 'Shared summary via your browser share sheet.'
                : 'Unable to export in this browser context.'}
        </p>
      ) : null}

      {/* Live Quorum-styled preview card */}
      <div className="mt-6 overflow-hidden rounded-2xl border border-[#BFD4F7]/20 bg-gradient-to-br from-[#03060E] via-[#071128] to-[#030816] p-6 sm:p-8 lg:p-10">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#7BA9FF]">
              GITHUB REWIND 2026
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#8FA3C4] tabular-nums">
              JAN 1 – DEC 31, 2026 UTC
            </p>

            <div className="mt-6 flex items-center gap-4">
              <div
                aria-hidden="true"
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#4F8BFF]/45 bg-[#0C1A38] font-display text-xl font-bold text-[#E8F0FF]"
              >
                {getInitials(displayName, login)}
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-2xl font-bold text-[#F2F6FF] sm:text-3xl">
                  {displayName || `@${login}`}
                </p>
                <p className="font-mono text-sm text-[#9FB3D4]">@{login}</p>
              </div>
            </div>
          </div>

          {/* Subtle 3x3 cobalt Quorum motif */}
          <div aria-hidden="true" className="hidden grid-cols-3 gap-1.5 sm:grid">
            {Array.from({ length: 9 }).map((_, idx) => (
              <span
                key={idx}
                className="h-7 w-7 rounded-[5px] border border-[#BFD4F7]/25"
                style={{
                  backgroundColor: `rgba(79, 139, 255, ${(0.14 + (idx % 3) * 0.14).toFixed(2)})`,
                }}
              />
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-[#7F94B8]">
              {personality.status === 'derived'
                ? 'DEVELOPER PERSONALITY'
                : 'PERSONALITY STATUS'}
            </p>
            <p className="mt-1.5 font-display text-xl font-bold text-[#F2F6FF] sm:text-2xl">
              {personality.title}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-[#7F94B8]">
              TOP 2026 LANGUAGE
            </p>
            <p className="mt-1.5 font-display text-xl font-bold text-[#7BA9FF] sm:text-2xl">
              {topLanguage}
            </p>
          </div>
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-white/[0.1] pt-6 sm:grid-cols-4">
          <div>
            <dt className="text-[11px] font-medium tracking-wide text-[#7F94B8]">Commits</dt>
            <dd className="mt-1 font-mono text-xl font-bold text-[#F2F6FF] tabular-nums sm:text-2xl">
              {commitsText}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium tracking-wide text-[#7F94B8]">
              Calendar Total
            </dt>
            <dd className="mt-1 font-mono text-xl font-bold text-[#F2F6FF] tabular-nums sm:text-2xl">
              {calendarTotalText}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium tracking-wide text-[#7F94B8]">PRs Opened</dt>
            <dd className="mt-1 font-mono text-xl font-bold text-[#F2F6FF] tabular-nums sm:text-2xl">
              {prsOpenedText}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium tracking-wide text-[#7F94B8]">
              Repos Created
            </dt>
            <dd className="mt-1 font-mono text-xl font-bold text-[#F2F6FF] tabular-nums sm:text-2xl">
              {reposCreatedText}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#8FA3C4] tabular-nums">
          <span>
            Active days: {activeDaysText} · Longest streak: {longestStreakText}
          </span>
          <span className="text-[#6C82A6]">Verified public GitHub 2026 snapshot</span>
        </div>
      </div>
    </div>
  );
});
