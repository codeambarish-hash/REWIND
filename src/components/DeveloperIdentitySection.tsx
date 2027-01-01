import { memo, useMemo } from 'react';
import { ArrowDown } from 'lucide-react';
import type { GitHubAccountInfo, GitHubActivityReport } from '../../server/githubTypes';
import {
  analyzeDeveloperPersonality,
  analyzeLanguageIdentity,
  deriveVerifiedAchievements,
  selectRepositoryHighlights,
} from '../utils/developerIdentity';
import type { RewindInsights } from '../utils/rewindInsights';
import { AchievementsGrid } from './identity/AchievementsGrid';
import { DeveloperIdentityCard } from './identity/DeveloperIdentityCard';
import { LanguageIdentityPanel } from './identity/LanguageIdentityPanel';
import { RepositoryHighlightsPanel } from './identity/RepositoryHighlightsPanel';
import { ShareableIdentityCard } from './identity/ShareableIdentityCard';

interface DeveloperIdentitySectionProps {
  report: GitHubActivityReport | null;
  insights: RewindInsights | null;
  connected: boolean;
  connectedAccount: GitHubAccountInfo | null;
  onJumpToConnect: () => void;
  reducedMotion: boolean;
}

export const DeveloperIdentitySection = memo(function DeveloperIdentitySection({
  report,
  insights,
  connected,
  connectedAccount,
  onJumpToConnect,
  reducedMotion,
}: DeveloperIdentitySectionProps) {
  const identityData = useMemo(() => {
    if (!report || !insights) return null;
    const languageIdentity = analyzeLanguageIdentity(report.ownerContributions.repositories);
    const repoHighlights = selectRepositoryHighlights(report);
    const personality = analyzeDeveloperPersonality(report, insights, languageIdentity);
    const achievements = deriveVerifiedAchievements(
      report,
      insights,
      languageIdentity,
      repoHighlights,
    );
    return {
      profile: report.targetProfile ?? connectedAccount,
      languageIdentity,
      repoHighlights,
      personality,
      achievements,
    };
  }, [connectedAccount, insights, report]);

  return (
    <section
      id="developer-identity"
      aria-labelledby="developer-identity-heading"
      className="quorum-deferred-section relative z-10 scroll-mt-16 border-t border-white/[0.08] bg-[#03060E]"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 lg:px-12 lg:py-28">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
              Developer Identity &amp; Verified Insights
            </p>
            <h2
              id="developer-identity-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F2F6FF] sm:text-4xl lg:text-[2.75rem]"
              style={{ textWrap: 'balance', lineHeight: 1.08 }}
            >
              Your 2026 developer identity
            </h2>
          </div>

          <div className="lg:col-span-5 lg:pb-1">
            <p className="max-w-xl text-sm leading-relaxed text-[#9BB0D1] sm:text-base">
              A personalized profile distilled from verified 2026 UTC GitHub activity—kept strictly
              separate from current profile and repository snapshot counters.
            </p>
          </div>
        </div>

        {!report || !insights || !identityData ? (
          <div
            className="quorum-glass-panel mt-12 rounded-xl p-8 sm:p-10"
            data-testid="developer-identity-empty"
          >
            <p className="font-mono text-xs text-[#7BA9FF]">
              {connected ? 'Awaiting 2026 activity collection' : 'GitHub connection required'}
            </p>
            <h3 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#F2F6FF]">
              No fabricated stats, no placeholder badges
            </h3>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A8BAD8]">
              {connected
                ? 'Your GitHub session is connected. Run 2026 activity collection in the Data Scope section below to generate your developer identity card, language breakdown, repository highlights, verified achievements, and downloadable PNG card.'
                : 'Connect GitHub via read-only OAuth in the Data Scope section below to transform verified 2026 activity for codeambarish-hash into your personalized developer identity.'}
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
            <DeveloperIdentityCard
              profile={identityData.profile}
              report={report}
              insights={insights}
              personality={identityData.personality}
              reducedMotion={reducedMotion}
            />

            <LanguageIdentityPanel languageIdentity={identityData.languageIdentity} />

            <RepositoryHighlightsPanel highlights={identityData.repoHighlights} />

            <AchievementsGrid achievements={identityData.achievements} />

            <ShareableIdentityCard
              profile={identityData.profile}
              report={report}
              insights={insights}
              personality={identityData.personality}
              languageIdentity={identityData.languageIdentity}
            />
          </div>
        )}
      </div>
    </section>
  );
});
