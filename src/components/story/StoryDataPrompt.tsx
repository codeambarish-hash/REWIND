import { memo } from 'react';
import { Link2 } from 'lucide-react';

interface StoryDataPromptProps {
  connected: boolean;
  onJumpToConnect: () => void;
  sceneName?: string;
}

export const StoryDataPrompt = memo(function StoryDataPrompt({
  connected,
  onJumpToConnect,
  sceneName,
}: StoryDataPromptProps) {
  return (
    <div className="quorum-glass-panel mt-10 max-w-2xl rounded-xl p-7 sm:p-9">
      <p className="text-xs font-medium text-[#7BA9FF]">Verified 2026 data required</p>
      <h3 className="mt-2 font-display text-lg font-bold text-[#F2F6FF] sm:text-xl">
        {connected ? 'Collect your 2026 activity to unlock this chapter' : 'Connect GitHub to begin your story'}
      </h3>
      <p className="mt-3 text-sm leading-relaxed text-[#9BB0D1]">
        {connected
          ? `Run Collect 2026 Activity in the Data Scope section below to populate ${
              sceneName ? sceneName : 'this chapter'
            } with verified GitHub API data.`
          : 'Authorize a read-only GitHub session below to load verified 2026 data for codeambarish-hash. No simulated numbers, estimates, or placeholder stats are displayed.'}
      </p>
      <button
        type="button"
        onClick={onJumpToConnect}
        className="quorum-cta mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-6 py-2.5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
      >
        <Link2 className="h-4 w-4" aria-hidden="true" />
        {connected ? 'Go to Collect 2026 Activity' : 'Connect GitHub'}
      </button>
    </div>
  );
});
