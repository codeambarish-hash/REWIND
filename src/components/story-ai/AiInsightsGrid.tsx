import { memo } from 'react';
import type { AiInsightCard } from '../../utils/developerStoryEngine';

interface AiInsightsGridProps {
  insights: AiInsightCard[];
}

export const AiInsightsGrid = memo(function AiInsightsGrid({ insights }: AiInsightsGridProps) {
  return (
    <div className="space-y-5" data-testid="ai-insights-grid">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#7BA9FF]">
            Evidence-Backed Intelligence
          </p>
          <h3 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F2F6FF]">
            Seven Key 2026 Insights
          </h3>
        </div>
        <p className="text-xs text-[#7F94B8]">
          Every insight cites verifiable public API records
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {insights.map((card, idx) => (
          <article
            key={card.id}
            data-testid={`ai-insight-card-${card.id}`}
            className={`min-w-0 flex flex-col justify-between rounded-xl border border-white/[0.09] bg-[#071024]/85 p-5 ${
              idx === insights.length - 1 ? 'md:col-span-2 lg:col-span-3' : ''
            }`}
          >
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#7BA9FF]">
                {card.category}
              </p>
              <h4 className="mt-2 font-display text-sm font-medium text-[#9FB3D4]">
                {card.title}
              </h4>
              <p
                className={`mt-1.5 break-words font-display text-xl font-bold tracking-tight ${
                  card.available ? 'text-[#F2F6FF]' : 'text-[#7F94B8]'
                }`}
              >
                {card.headline}
              </p>
              <p className="mt-2.5 text-xs leading-relaxed text-[#BFD4F7] sm:text-sm">
                {card.detail}
              </p>
            </div>

            <div className="mt-4 border-t border-white/[0.08] pt-3 text-[11px]">
              <p className="break-words font-mono text-[#7BA9FF]">{card.evidence}</p>
              <p className="mt-1 text-[#7F94B8]">Source: {card.source}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
});
