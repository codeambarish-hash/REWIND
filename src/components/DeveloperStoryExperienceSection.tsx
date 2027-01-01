import { memo, useCallback, useMemo, useState } from 'react';
import { ArrowDown, Info, Sparkles } from 'lucide-react';
import type { GitHubAccountInfo, GitHubActivityReport } from '../../server/githubTypes';
import { buildDeveloperStoryPackage } from '../utils/developerStoryEngine';
import { loadCircularAvatarDataUrl } from '../utils/reportAvatar';
import { generateRewindPdfBlob, triggerBlobDownload } from '../utils/reportPdfExporter';
import type { RewindInsights } from '../utils/rewindInsights';
import { buildRewindReportModel } from '../utils/rewindReportModel';
import { AiInsightsGrid } from './story-ai/AiInsightsGrid';
import { FinalRewindReveal } from './story-ai/FinalRewindReveal';
import { NarrativeChapterStage } from './story-ai/NarrativeChapterStage';
import { PersonalityEvolutionPanel } from './story-ai/PersonalityEvolutionPanel';
import { RepositoryTimelinePanel } from './story-ai/RepositoryTimelinePanel';

interface DeveloperStoryExperienceSectionProps {
  report: GitHubActivityReport | null;
  insights: RewindInsights | null;
  connected: boolean;
  connectedAccount: GitHubAccountInfo | null;
  includeAiStory: boolean;
  onToggleIncludeAiStory: (next: boolean) => void;
  onReplayStory: () => void;
  onJumpToReport: () => void;
  onJumpToConnect: () => void;
  reducedMotion: boolean;
}

export const DeveloperStoryExperienceSection = memo(function DeveloperStoryExperienceSection({
  report,
  insights,
  connected,
  connectedAccount,
  includeAiStory,
  onToggleIncludeAiStory,
  onReplayStory,
  onJumpToReport,
  onJumpToConnect,
  reducedMotion,
}: DeveloperStoryExperienceSectionProps) {
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const story = useMemo(() => {
    if (!report) return null;
    return buildDeveloperStoryPackage(report, connectedAccount, insights);
  }, [connectedAccount, insights, report]);

  const handleReplay = useCallback(() => {
    setActiveChapterIdx(0);
    onReplayStory();
  }, [onReplayStory]);

  const handleDownloadYearbookPdf = useCallback(async () => {
    if (!report) return;
    setExportStatus(null);
    setExportError(null);
    setIsExportingPdf(true);
    try {
      const model = buildRewindReportModel(report, connectedAccount, insights);
      const avatarDataUrl = await loadCircularAvatarDataUrl(model.header.avatarUrl, 256);
      const blob = await generateRewindPdfBlob(model, avatarDataUrl, {
        includeAiStory,
      });
      if (blob.size < 1000) {
        throw new Error('Generated PDF appears incomplete. Please try again.');
      }
      const filename = `${model.filenameSlug}.pdf`;
      triggerBlobDownload(blob, filename);
      const pageCount = includeAiStory ? 6 : 5;
      setExportStatus(
        `Downloaded ${filename} (${Math.round(blob.size / 1024)} KB, ${pageCount} A4 pages).`,
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to generate Yearbook PDF report.',
      );
    } finally {
      setIsExportingPdf(false);
    }
  }, [connectedAccount, includeAiStory, insights, report]);

  return (
    <section
      id="ai-developer-story"
      aria-labelledby="ai-developer-story-heading"
      className="quorum-deferred-section relative z-10 scroll-mt-16 border-t border-white/[0.08] bg-[#03060E]"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 lg:px-12 lg:py-28">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="min-w-0 lg:col-span-7">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#7BA9FF]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Developer Story &amp; Ultimate Yearbook
            </p>
            <h2
              id="ai-developer-story-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] sm:text-4xl lg:text-[2.75rem]"
              style={{ textWrap: 'balance', lineHeight: 1.08 }}
            >
              Your 2026 Developer Story
            </h2>
          </div>

          <div className="min-w-0 lg:col-span-5 lg:pb-1">
            <p className="max-w-xl text-sm leading-relaxed text-[#9BB0D1] sm:text-base">
              A seven-chapter interactive narrative, evidence-backed intelligence, multi-trait
              evolution, and chronological repository timeline generated strictly from verified 2026
              UTC records.
            </p>
          </div>
        </div>

        {!story ? (
          <div
            className="quorum-glass-panel mt-12 rounded-xl p-8 sm:p-10"
            data-testid="ai-story-empty"
          >
            <p className="font-mono text-xs text-[#7BA9FF]">
              {connected ? 'Awaiting 2026 activity collection' : 'GitHub connection required'}
            </p>
            <h3 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#F2F6FF]">
              Unlock your verified 2026 story and yearbook
            </h3>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A8BAD8]">
              {connected
                ? 'Run 2026 activity collection in the Data Scope section below to assemble your seven-chapter narrative, evidence-backed insights, repository timeline, and yearbook export.'
                : 'Connect GitHub via read-only OAuth in the Data Scope section below. No fabricated story, invented feelings, or placeholder milestones are ever displayed.'}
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
          <div className="mt-12 space-y-10">
            {/* Explicit Architecture Disclosure + Optional Yearbook Export Toggle */}
            <div className="flex flex-col gap-4 rounded-xl border border-white/[0.1] bg-[#060E20]/90 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7BA9FF]" aria-hidden="true" />
                <div className="min-w-0 space-y-1 text-xs">
                  <p className="font-semibold text-[#E8F0FF]">
                    Verified Analytics vs. Local Narrative Prose
                  </p>
                  <p className="leading-relaxed text-[#9FB3D4]">{story.disclosure}</p>
                </div>
              </div>

              <label className="inline-flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg border border-white/[0.12] bg-[#040916] px-3.5 py-2.5 text-xs font-medium text-[#DCE7FA]">
                <input
                  type="checkbox"
                  checked={includeAiStory}
                  onChange={(event) => onToggleIncludeAiStory(event.target.checked)}
                  data-testid="story-toggle-include-yearbook"
                  className="h-4 w-4 cursor-pointer rounded border-white/30 bg-[#0A152E] accent-[#1D5BFF]"
                />
                <span className="whitespace-nowrap">Include in PDF &amp; PNG Yearbook</span>
              </label>
            </div>

            {/* Executive Introduction */}
            <p className="max-w-4xl text-base leading-relaxed text-[#C2D4F2] sm:text-lg">
              {story.introduction}
            </p>

            {/* 7-Chapter Interactive Narrative Stage */}
            <NarrativeChapterStage
              chapters={story.chapters}
              activeIndex={activeChapterIdx}
              onSelectIndex={setActiveChapterIdx}
              reducedMotion={reducedMotion}
            />

            {/* 7 Evidence-Backed Insight Cards */}
            <AiInsightsGrid insights={story.insights} />

            {/* Multi-Trait Developer Personality Evolution */}
            <PersonalityEvolutionPanel evolution={story.evolution} />

            {/* Chronological Jan-Dec 2026 Repository Timeline */}
            <RepositoryTimelinePanel timeline={story.repositoryTimeline} />

            {/* Verified Achievements Snapshot (if any) */}
            {story.achievements.length > 0 ? (
              <div className="space-y-4" data-testid="ai-story-achievements">
                <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
                  Verified 2026 Milestones
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {story.achievements.map((ach) => (
                    <article
                      key={ach.id}
                      className="min-w-0 rounded-xl border border-white/[0.08] bg-[#071024]/85 p-4"
                    >
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#7BA9FF]">
                        {ach.category}
                      </p>
                      <h4 className="mt-1.5 font-display text-base font-bold text-[#F2F6FF]">
                        {ach.title}
                      </h4>
                      <p className="mt-1 text-xs text-[#BFD4F7]">{ach.evidence}</p>
                      <p className="mt-2 text-[11px] text-[#7F94B8]">Source: {ach.source}</p>
                    </article>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Final Rewind Closing Experience */}
            <FinalRewindReveal
              finalReveal={story.finalReveal}
              includeAiStory={includeAiStory}
              isExportingPdf={isExportingPdf}
              exportStatus={exportStatus}
              exportError={exportError}
              onReplayStory={handleReplay}
              onDownloadYearbookPdf={handleDownloadYearbookPdf}
              onJumpToReport={onJumpToReport}
            />
          </div>
        )}
      </div>
    </section>
  );
});
