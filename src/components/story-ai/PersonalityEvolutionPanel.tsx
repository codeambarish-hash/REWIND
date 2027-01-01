import { memo } from 'react';
import { Layers3 } from 'lucide-react';
import type { DeveloperStoryPackage } from '../../utils/developerStoryEngine';

interface PersonalityEvolutionPanelProps {
  evolution: DeveloperStoryPackage['evolution'];
}

export const PersonalityEvolutionPanel = memo(function PersonalityEvolutionPanel({
  evolution,
}: PersonalityEvolutionPanelProps) {
  return (
    <div
      className="rounded-2xl border border-white/[0.09] bg-[#071024]/85 p-5 sm:p-7"
      data-testid="ai-personality-evolution"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
            Developer Personality Evolution
          </p>
          <h3 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F2F6FF]">
            {evolution.primaryTitle}
          </h3>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#A8BAD8]">
            {evolution.summary}
          </p>
        </div>

        <p className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs text-[#BFD4F7] tabular-nums">
          <Layers3 className="h-3.5 w-3.5 text-[#7BA9FF]" aria-hidden="true" />
          {evolution.traits.length} verified {evolution.traits.length === 1 ? 'trait' : 'traits'}
        </p>
      </div>

      {evolution.traits.length === 0 ? (
        <div
          className="mt-6 rounded-xl border border-white/[0.08] bg-[#040916]/80 p-5 text-sm text-[#9FB3D4]"
          data-testid="ai-evolution-empty"
        >
          No multi-trait labels were forced because verified 2026 UTC thresholds were not met or
          core metrics were unavailable.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {evolution.traits.map((trait) => (
            <article
              key={trait.id}
              data-testid={`ai-trait-${trait.id}`}
              className="min-w-0 rounded-xl border border-[#4F8BFF]/25 bg-[#050C1C] p-4"
            >
              <h4 className="font-display text-base font-bold text-[#F2F6FF]">{trait.title}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-[#BFD4F7]">{trait.description}</p>
              <div className="mt-3.5 border-t border-white/[0.08] pt-3 text-[11px]">
                <p className="break-words font-mono text-[#7BA9FF]">{trait.evidence}</p>
                <p className="mt-1 text-[#7F94B8]">Rule: {trait.thresholdRule}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
});
