import { memo, useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  SOCIAL_CARDS_META,
  renderSocialCardBlob,
  renderSocialCardCanvas,
  type SocialCardKind,
} from '../../utils/reportCanvasExporter';
import { triggerBlobDownload } from '../../utils/reportPdfExporter';
import type { RewindReportModel } from '../../utils/rewindReportModel';

interface SocialCardsGalleryProps {
  model: RewindReportModel;
  avatarDataUrl: string | null;
}

export const SocialCardsGallery = memo(function SocialCardsGallery({
  model,
  avatarDataUrl,
}: SocialCardsGalleryProps) {
  const [previews, setPreviews] = useState<Partial<Record<SocialCardKind, string>>>({});
  const [busyCard, setBusyCard] = useState<SocialCardKind | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const urls: string[] = [];

    const buildPreviews = async () => {
      const next: Partial<Record<SocialCardKind, string>> = {};
      for (const meta of SOCIAL_CARDS_META) {
        try {
          const canvas = await renderSocialCardCanvas(meta.kind, model, avatarDataUrl);
          const url = canvas.toDataURL('image/png');
          next[meta.kind] = url;
          urls.push(url);
        } catch {
          // Keep card downloadable even if preview fails
        }
      }
      if (active) setPreviews(next);
    };

    void buildPreviews();
    return () => {
      active = false;
    };
  }, [avatarDataUrl, model]);

  const handleDownloadCard = useCallback(
    async (kind: SocialCardKind, suffix: string, label: string) => {
      setBusyCard(kind);
      setErrorMessage(null);
      setStatusMessage(null);
      try {
        const blob = await renderSocialCardBlob(kind, model, avatarDataUrl);
        triggerBlobDownload(blob, `${model.filenameSlug}-${suffix}.png`);
        setStatusMessage(`Downloaded "${label}" (1200 × 630 PNG).`);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : `Failed to export "${label}" card.`,
        );
      } finally {
        setBusyCard(null);
      }
    },
    [avatarDataUrl, model],
  );

  return (
    <div
      className="quorum-glass-panel rounded-xl p-6 sm:p-8"
      data-testid="social-cards-gallery"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
            Individual Shareable Cards
          </p>
          <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-[#F2F6FF] sm:text-2xl">
            Five downloadable social highlights
          </h3>
        </div>
        <p className="text-xs text-[#7F94B8]">1200 × 630 PNG · Rendered locally in your browser</p>
      </div>

      {statusMessage ? (
        <p role="status" aria-live="polite" className="mt-3 text-xs font-medium text-[#7BA9FF]">
          {statusMessage}
        </p>
      ) : null}
      {errorMessage ? (
        <p role="alert" className="mt-3 text-xs font-medium text-[#FCA5A5]">
          {errorMessage}
        </p>
      ) : null}

      <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {SOCIAL_CARDS_META.map((card) => {
          const previewUrl = previews[card.kind];
          const isBusy = busyCard === card.kind;
          return (
            <article
              key={card.kind}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-white/[0.09] bg-[#060C1B]/90"
            >
              <div>
                <div className="aspect-[1200/630] w-full overflow-hidden border-b border-white/[0.07] bg-[#03060E]">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={`${card.title} social card preview`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-[#7F94B8]">
                      Rendering preview…
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <h4 className="font-display text-sm font-bold text-[#F2F6FF]">{card.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#9FB3D4]">{card.subtitle}</p>
                </div>
              </div>

              <div className="px-4 pb-4">
                <button
                  type="button"
                  disabled={isBusy}
                  data-testid={`download-social-${card.kind}`}
                  onClick={() => handleDownloadCard(card.kind, card.filenameSuffix, card.title)}
                  className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-white/[0.15] bg-[#0B152A] px-3 py-2 text-xs font-semibold text-[#E8F0FF] transition-colors hover:border-[#4F8BFF]/60 hover:bg-[#122244] disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                >
                  <Download className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
                  {isBusy ? 'Exporting PNG…' : 'Download PNG'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
});
