import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileDown,
  Images,
  Link2,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import type { GitHubAccountInfo, GitHubActivityReport } from '../../server/githubTypes';
import { loadCircularAvatarDataUrl } from '../utils/reportAvatar';
import { renderFullReportPages } from '../utils/reportCanvasExporter';
import { generateRewindPdfBlob, triggerBlobDownload } from '../utils/reportPdfExporter';
import type { RewindInsights } from '../utils/rewindInsights';
import { buildRewindReportModel } from '../utils/rewindReportModel';
import { ReportPreview } from './report/ReportPreview';
import { SocialCardsGallery } from './report/SocialCardsGallery';

interface RewindReportSectionProps {
  report: GitHubActivityReport | null;
  insights: RewindInsights | null;
  connected: boolean;
  connectedAccount: GitHubAccountInfo | null;
  includeAiStory: boolean;
  onToggleIncludeAiStory: (next: boolean) => void;
  onJumpToConnect: () => void;
}

export const RewindReportSection = memo(function RewindReportSection({
  report,
  insights,
  connected,
  connectedAccount,
  includeAiStory,
  onToggleIncludeAiStory,
  onJumpToConnect,
}: RewindReportSectionProps) {
  const [showPreview, setShowPreview] = useState(true);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [busyTask, setBusyTask] = useState<'none' | 'pdf' | 'png'>('none');
  const [progressText, setProgressText] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const model = useMemo(() => {
    if (!report) return null;
    return buildRewindReportModel(report, connectedAccount, insights);
  }, [connectedAccount, insights, report]);

  useEffect(() => {
    let cancelled = false;
    if (!model?.header.avatarUrl) {
      setAvatarDataUrl(null);
      return;
    }
    void loadCircularAvatarDataUrl(model.header.avatarUrl, 256).then((dataUrl) => {
      if (!cancelled) setAvatarDataUrl(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [model?.header.avatarUrl]);

  const clearFeedback = useCallback(() => {
    setSuccessText(null);
    setErrorText(null);
  }, []);

  const handleDownloadPdf = useCallback(async () => {
    if (!model) return;
    const pageCount = includeAiStory ? 6 : 5;
    clearFeedback();
    setBusyTask('pdf');
    setProgressText(
      includeAiStory
        ? 'Building 6-page A4 Yearbook PDF with AI Developer Story & deep analytics…'
        : 'Building 5-page A4 vector PDF with heatmap & deep analytics…',
    );
    try {
      const freshAvatar =
        avatarDataUrl ?? (await loadCircularAvatarDataUrl(model.header.avatarUrl, 256));
      const blob = await generateRewindPdfBlob(model, freshAvatar, { includeAiStory });
      if (blob.size < 1000) {
        throw new Error('Generated PDF appears incomplete. Please try again.');
      }
      const filename = `${model.filenameSlug}.pdf`;
      triggerBlobDownload(blob, filename);
      setSuccessText(
        `Downloaded ${filename} (${Math.round(blob.size / 1024)} KB, ${pageCount} A4 pages).`,
      );
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to generate PDF report.');
    } finally {
      setBusyTask('none');
      setProgressText(null);
    }
  }, [avatarDataUrl, clearFeedback, includeAiStory, model]);

  const handleDownloadFullImages = useCallback(async () => {
    if (!model) return;
    const pageCount = includeAiStory ? 6 : 5;
    clearFeedback();
    setBusyTask('png');
    setProgressText(`Rendering ${pageCount} numbered high-resolution PNG report pages…`);
    try {
      const freshAvatar =
        avatarDataUrl ?? (await loadCircularAvatarDataUrl(model.header.avatarUrl, 256));
      const pages = await renderFullReportPages(model, freshAvatar, { includeAiStory });
      for (let i = 0; i < pages.length; i += 1) {
        triggerBlobDownload(pages[i].blob, pages[i].filename);
        // Brief pause avoids browser throttling multi-file downloads
        if (i < pages.length - 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 180));
        }
      }
      setSuccessText(
        `Downloaded ${pages.length} numbered high-resolution PNG pages (${model.filenameSlug}-page-1..${pages.length}.png).`,
      );
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Unable to export full report PNG pages.',
      );
    } finally {
      setBusyTask('none');
      setProgressText(null);
    }
  }, [avatarDataUrl, clearFeedback, includeAiStory, model]);

  const handleCopyShareUrl = useCallback(async () => {
    clearFeedback();
    const shareUrl = `${window.location.origin}${window.location.pathname}#rewind-report`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('textarea');
        input.value = shareUrl;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedUrl(true);
      setSuccessText('Copied public report link to clipboard (no private data included).');
      window.setTimeout(() => setCopiedUrl(false), 2600);
    } catch {
      setErrorText('Unable to copy share link in this browser context.');
    }
  }, [clearFeedback]);

  const handleNativeShare = useCallback(async () => {
    if (!model) return;
    clearFeedback();
    const shareUrl = `${window.location.origin}${window.location.pathname}#rewind-report`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `GitHub Rewind 2026 — @${model.header.login}`,
          text: model.sharing.shareText,
          url: shareUrl,
        });
        setSuccessText('Opened native share sheet with your public summary.');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    await handleCopyShareUrl();
  }, [clearFeedback, handleCopyShareUrl, model]);

  return (
    <section
      id="rewind-report"
      aria-labelledby="rewind-report-heading"
      className="quorum-deferred-section relative z-10 scroll-mt-16 border-t border-white/[0.08] bg-[#040814]"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 lg:px-12 lg:py-28">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
              Complete Report, Export &amp; Sharing
            </p>
            <h2
              id="rewind-report-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] sm:text-4xl lg:text-[2.75rem]"
              style={{ textWrap: 'balance', lineHeight: 1.08 }}
            >
              Your 2026 Rewind Report
            </h2>
          </div>

          <div className="lg:col-span-5 lg:pb-1">
            <p className="max-w-xl text-sm leading-relaxed text-[#9BB0D1] sm:text-base">
              Preview your verified report, download a {includeAiStory ? 'six-page' : 'five-page'}{' '}
              A4 vector PDF or {includeAiStory ? 'six' : 'five'} high-resolution PNG pages, and
              share social highlight cards.
            </p>
          </div>
        </div>

        {!model ? (
          <div
            className="quorum-glass-panel mt-12 rounded-xl p-8 sm:p-10"
            data-testid="rewind-report-empty"
          >
            <p className="font-mono text-xs text-[#7BA9FF]">
              {connected ? 'Awaiting 2026 activity collection' : 'GitHub connection required'}
            </p>
            <h3 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#F2F6FF]">
              Generate your verified report when data is ready
            </h3>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A8BAD8]">
              {connected
                ? 'Run 2026 activity collection in the Data Scope section below to unlock your full multi-page PDF export, high-resolution PNG report pages, and five social cards.'
                : 'Connect GitHub via read-only OAuth in the Data Scope section below. No placeholder PDF, mock heatmap, or fabricated report is ever exported.'}
            </p>
            <button
              type="button"
              onClick={onJumpToConnect}
              className="quorum-cta mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-6 py-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
            >
              {connected ? 'Go to Data Collection' : 'Connect GitHub'}
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="mt-12 space-y-6">
            {/* Export & Sharing Toolbar */}
            <div className="quorum-glass-panel rounded-xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={busyTask !== 'none'}
                  onClick={handleDownloadPdf}
                  data-testid="download-report-pdf"
                  className="quorum-cta inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                >
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                  {busyTask === 'pdf' ? 'Generating PDF…' : 'Download PDF (A4)'}
                </button>

                <button
                  type="button"
                  disabled={busyTask !== 'none'}
                  onClick={handleDownloadFullImages}
                  data-testid="download-report-pngs"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-[#4F8BFF]/40 bg-[#0B1730] px-4 py-2.5 text-sm font-semibold text-[#E8F0FF] whitespace-nowrap transition-colors hover:border-[#7BA9FF]/70 hover:bg-[#13264C] disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                >
                  <Images className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
                  {busyTask === 'png'
                    ? `Rendering ${includeAiStory ? 6 : 5} PNG Pages…`
                    : 'Download Full Rewind as Image'}
                </button>

                <button
                  type="button"
                  onClick={handleCopyShareUrl}
                  data-testid="copy-report-url"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.15] bg-[#081226] px-4 py-2.5 text-sm font-medium text-[#E8F0FF] whitespace-nowrap transition-colors hover:border-[#4F8BFF]/55 hover:bg-[#101E3A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                >
                  {copiedUrl ? (
                    <Check className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
                  ) : (
                    <Link2 className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
                  )}
                  {copiedUrl ? 'Link Copied' : 'Copy Share URL'}
                </button>

                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.15] bg-[#081226] px-4 py-2.5 text-sm font-medium text-[#E8F0FF] whitespace-nowrap transition-colors hover:border-[#4F8BFF]/55 hover:bg-[#101E3A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                >
                  <Share2 className="h-4 w-4 text-[#7BA9FF]" aria-hidden="true" />
                  Share Report
                </button>

                <button
                  type="button"
                  onClick={() => setShowPreview((prev) => !prev)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-white/[0.12] bg-transparent px-4 py-2.5 text-sm font-medium text-[#BFD4F7] whitespace-nowrap transition-colors hover:bg-white/[0.05] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] lg:ml-auto"
                >
                  {showPreview ? (
                    <>
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                      Hide Preview
                    </>
                  ) : (
                    <>
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      Preview Report
                    </>
                  )}
                </button>
              </div>

              {progressText ? (
                <p role="status" aria-live="polite" className="mt-3 text-xs font-medium text-[#BFD4F7]">
                  {progressText}
                </p>
              ) : null}
              {successText ? (
                <p
                  role="status"
                  aria-live="polite"
                  data-testid="report-export-status"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#7BA9FF]"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {successText}
                </p>
              ) : null}
              {errorText ? (
                <p role="alert" className="mt-3 text-xs font-medium text-[#FCA5A5]">
                  {errorText}
                </p>
              ) : null}

              {/* Optional AI Developer Story Yearbook Toggle */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2.5 font-medium text-[#DCE7FA]">
                  <input
                    type="checkbox"
                    checked={includeAiStory}
                    onChange={(event) => onToggleIncludeAiStory(event.target.checked)}
                    data-testid="toggle-include-ai-story"
                    className="h-4 w-4 cursor-pointer rounded border-white/30 bg-[#0A152E] accent-[#1D5BFF]"
                  />
                  <span>Include AI Developer Story &amp; Yearbook section</span>
                </label>
                <span
                  data-testid="report-page-count-label"
                  className="font-mono text-[11px] text-[#7BA9FF] tabular-nums"
                >
                  {includeAiStory ? '6 A4 pages / 6 PNG pages' : '5 A4 pages / 5 PNG pages'}
                </span>
              </div>

              {/* Transparent Sharing Disclosure */}
              <div className="mt-4 flex flex-wrap items-start gap-2.5 border-t border-white/[0.08] pt-4 text-xs text-[#8FA3C4]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7BA9FF]" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-medium text-[#C2D4F2]">What will be included when sharing</p>
                  <p className="leading-relaxed">
                    {model.sharing.disclosureItems.join(' · ')}
                  </p>
                </div>
              </div>
            </div>

            {showPreview ? (
              <ReportPreview model={model} includeAiStory={includeAiStory} />
            ) : null}

            <SocialCardsGallery model={model} avatarDataUrl={avatarDataUrl} />
          </div>
        )}
      </div>
    </section>
  );
});
