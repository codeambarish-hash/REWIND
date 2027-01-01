import { memo } from 'react';
import { Award } from 'lucide-react';
import type { VerifiedAchievement } from '../../utils/developerIdentity';

interface AchievementsGridProps {
  achievements: VerifiedAchievement[];
}

export const AchievementsGrid = memo(function AchievementsGrid({
  achievements,
}: AchievementsGridProps) {
  return (
    <div className="quorum-glass-panel rounded-xl p-6 sm:p-8" data-testid="achievements-grid">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#7BA9FF]">
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            Verified 2026 Milestones
          </p>
          <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-[#F2F6FF] sm:text-2xl">
            Personal achievements earned from real activity
          </h3>
        </div>
        <p className="text-xs text-[#7F94B8]">
          Only milestones supported by verified 2026 API records appear here
        </p>
      </div>

      {achievements.length === 0 ? (
        <div className="mt-6 border-t border-white/[0.08] pt-6 text-sm text-[#9BB0D1]">
          No milestone thresholds have been reached yet in the verified 2026 UTC dataset.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.map((achievement) => (
            <article
              key={achievement.id}
              className="flex flex-col justify-between rounded-xl border border-white/[0.09] bg-[#060C1B]/80 p-5"
            >
              <div>
                <p className="text-[11px] font-medium tracking-wide text-[#7BA9FF]">
                  {achievement.category}
                  <span aria-hidden="true" className="mx-2 text-[#4F688F]">
                    ·
                  </span>
                  <span className="text-[#7F94B8]">{achievement.source}</span>
                </p>
                <h4 className="mt-2.5 font-display text-lg font-bold tracking-tight text-[#F2F6FF]">
                  {achievement.title}
                </h4>
                <p className="mt-2 text-xs leading-relaxed text-[#A8BAD8]">
                  {achievement.evidence}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
});
