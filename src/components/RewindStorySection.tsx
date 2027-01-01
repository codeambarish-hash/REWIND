import {
  Suspense,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { GitHubAccountInfo, GitHubActivityReport } from '../../server/githubTypes';
import type { SlabIndex } from '../scene/cubeMath';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import {
  deriveCodingPersonality,
  deriveRewindInsights,
  type RewindInsights,
} from '../utils/rewindInsights';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import { STORY_CHAPTERS, TOTAL_STORY_CHAPTERS } from './story/storyChapters';
import { StoryNavRail } from './story/StoryNavRail';
import { StoryScenesA } from './story/StoryScenesA';

const loadScenesB = () =>
  import('./story/StoryScenesB').then((mod) => ({
    default: mod.StoryScenesB,
  }));

const StoryScenesB = lazyWithRetry(loadScenesB);

interface RewindStorySectionProps {
  report: GitHubActivityReport | null;
  insights?: RewindInsights | null;
  connected: boolean;
  connectedAccount?: GitHubAccountInfo | null;
  activeScene: number;
  jumpToken?: number;
  onSceneChange: (sceneIndex: number) => void;
  onFocusLayer: (layer: SlabIndex | null) => void;
  onJumpToConnect: () => void;
  onBackToHero: () => void;
  reducedMotion: boolean;
}

export const RewindStorySection = memo(function RewindStorySection({
  report,
  insights: providedInsights,
  connected,
  connectedAccount = null,
  activeScene,
  jumpToken = 0,
  onSceneChange,
  onFocusLayer,
  onJumpToConnect,
  onBackToHero,
  reducedMotion,
}: RewindStorySectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const programmaticLockUntilRef = useRef(0);
  const inStoryViewportRef = useRef(false);
  const activeSceneRef = useRef(activeScene);
  activeSceneRef.current = activeScene;

  const [inStoryViewport, setInStoryViewport] = useState(false);
  const [scenesBReady, setScenesBReady] = useState(false);
  const [revealedScenes, setRevealedScenes] = useState<Record<number, boolean>>(() => ({
    0: true,
    [activeScene]: true,
  }));

  const derivedInsights = useMemo(
    () => (providedInsights !== undefined ? null : report ? deriveRewindInsights(report) : null),
    [providedInsights, report],
  );
  const insights = providedInsights !== undefined ? providedInsights : derivedInsights;

  const personality = useMemo(
    () => (report && insights ? deriveCodingPersonality(report, insights) : null),
    [report, insights],
  );

  // Preload lazy Scenes 05-08 during browser idle time so jumps are instant
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const trigger = () => {
      void loadScenesB().then(() => setScenesBReady(true));
    };
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(trigger, { timeout: 1200 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(trigger, 300);
    return () => window.clearTimeout(timer);
  }, []);

  const scrollToSceneElement = useCallback(
    (index: number) => {
      const chapter = STORY_CHAPTERS[index];
      if (!chapter) return;

      const doScroll = () => {
        const el = document.getElementById(chapter.id);
        if (!el) return false;
        programmaticLockUntilRef.current = performance.now() + 750;
        el.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
        return true;
      };

      if (!doScroll() && index >= 4) {
        void loadScenesB().then(() => {
          setScenesBReady(true);
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(doScroll);
          });
        });
      }
    },
    [reducedMotion],
  );

  const navigateToScene = useCallback(
    (index: number) => {
      const bounded = Math.max(0, Math.min(TOTAL_STORY_CHAPTERS - 1, index));
      setRevealedScenes((prev) => (prev[bounded] ? prev : { ...prev, [bounded]: true }));
      onSceneChange(bounded);
      scrollToSceneElement(bounded);
    },
    [onSceneChange, scrollToSceneElement],
  );

  // Respond to external jump requests (e.g., clicking "Open in Rewind Story" in 3D CubeLayerPanel)
  useEffect(() => {
    if (jumpToken === 0) return;
    setRevealedScenes((prev) => (prev[activeScene] ? prev : { ...prev, [activeScene]: true }));
    scrollToSceneElement(activeScene);
  }, [jumpToken, activeScene, scrollToSceneElement]);

  const handleReplay = useCallback(() => {
    // Re-arm scroll reveals for chapters 2-8 while keeping chapter 1 crisp and immediate
    setRevealedScenes({ 0: true });
    onSceneChange(0);
    scrollToSceneElement(0);
  }, [onSceneChange, scrollToSceneElement]);

  const handleSkipIntro = useCallback(() => {
    navigateToScene(1);
  }, [navigateToScene]);

  const handlePrev = useCallback(() => {
    if (activeSceneRef.current > 0) {
      navigateToScene(activeSceneRef.current - 1);
    }
  }, [navigateToScene]);

  const handleNext = useCallback(() => {
    if (activeSceneRef.current < TOTAL_STORY_CHAPTERS - 1) {
      navigateToScene(activeSceneRef.current + 1);
    }
  }, [navigateToScene]);

  // Single IntersectionObserver tracking story container visibility (for right-edge chapter dots)
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        inStoryViewportRef.current = visible;
        setInStoryViewport(visible);
      },
      { threshold: 0.04, rootMargin: '-64px 0px -80px 0px' },
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  // Single shared IntersectionObserver for scroll-spy + compositor-only chapter reveal
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const nodes = Array.from(section.querySelectorAll<HTMLElement>('[data-story-scene]'));
    if (nodes.length === 0) return;

    if (typeof IntersectionObserver === 'undefined') {
      const all: Record<number, boolean> = {};
      for (const ch of STORY_CHAPTERS) all[ch.index] = true;
      setRevealedScenes(all);
      return;
    }

    const ratios = new Map<number, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        let newlyRevealed: number[] | null = null;
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset.storyScene);
          if (!Number.isFinite(idx)) continue;

          ratios.set(idx, entry.isIntersecting ? entry.intersectionRatio : 0);
          if (entry.isIntersecting) {
            if (!newlyRevealed) newlyRevealed = [];
            newlyRevealed.push(idx);
          }
        }

        if (newlyRevealed) {
          setRevealedScenes((prev) => {
            let changed = false;
            const next = { ...prev };
            for (const idx of newlyRevealed!) {
              if (!next[idx]) {
                next[idx] = true;
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        }

        // Update active chapter smoothly from scroll position unless locked by click transition
        if (performance.now() < programmaticLockUntilRef.current) return;

        let bestIdx = -1;
        let bestRatio = 0;
        ratios.forEach((ratio, idx) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestIdx = idx;
          }
        });

        if (bestIdx >= 0 && bestRatio >= 0.2 && bestIdx !== activeSceneRef.current) {
          onSceneChange(bestIdx);
        }
      },
      {
        threshold: [0.1, 0.25, 0.45, 0.65],
        rootMargin: '-12% 0px -18% 0px',
      },
    );

    for (const node of nodes) {
      observer.observe(node);
    }

    return () => observer.disconnect();
  }, [scenesBReady, onSceneChange]);

  // Keyboard navigation across chapters (ignores form fields)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'ArrowRight' && activeSceneRef.current < TOTAL_STORY_CHAPTERS - 1) {
        navigateToScene(activeSceneRef.current + 1);
      } else if (event.key === 'ArrowLeft' && activeSceneRef.current > 0) {
        navigateToScene(activeSceneRef.current - 1);
      } else if (
        event.key === 'ArrowDown' &&
        inStoryViewportRef.current &&
        event.altKey &&
        activeSceneRef.current < TOTAL_STORY_CHAPTERS - 1
      ) {
        event.preventDefault();
        navigateToScene(activeSceneRef.current + 1);
      } else if (
        event.key === 'ArrowUp' &&
        inStoryViewportRef.current &&
        event.altKey &&
        activeSceneRef.current > 0
      ) {
        event.preventDefault();
        navigateToScene(activeSceneRef.current - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigateToScene]);

  return (
    <section
      ref={sectionRef}
      id="rewind-story"
      aria-label="GitHub Rewind 2026 Cinematic Story"
      data-testid="rewind-story-section"
      data-active-scene={String(activeScene + 1)}
      data-total-scenes={String(TOTAL_STORY_CHAPTERS)}
      className="relative z-10 scroll-mt-16 border-t border-white/[0.08] bg-[#040915]"
    >
      <StoryNavRail
        activeScene={activeScene}
        inStoryViewport={inStoryViewport}
        onSelectScene={navigateToScene}
        onPrev={handlePrev}
        onNext={handleNext}
        onSkipIntro={handleSkipIntro}
        onReplay={handleReplay}
      />

      {/* Scenes 01–04 — immediately available for instant storytelling */}
      <StoryScenesA
        report={report}
        insights={insights}
        connected={connected}
        connectedAccount={connectedAccount}
        activeScene={activeScene}
        revealedScenes={revealedScenes}
        onSelectScene={navigateToScene}
        onFocusLayer={onFocusLayer}
        onJumpToConnect={onJumpToConnect}
        onBackToHero={onBackToHero}
        reducedMotion={reducedMotion}
      />

      {/* Scenes 05–08 — lazy-loaded for optimal initial load performance */}
      <SectionErrorBoundary
        sectionId="rewind-story-chapters-b"
        sectionLabel="Cinematic Story Chapters 05–08"
      >
        <Suspense
          fallback={
            <div
              aria-busy="true"
              className="flex min-h-[420px] items-center justify-center border-t border-white/[0.07] bg-[#040915] px-5 text-xs text-[#7F94B8]"
            >
              Loading remaining chapters…
            </div>
          }
        >
          <StoryScenesB
            report={report}
            insights={insights}
            personality={personality}
            connected={connected}
            connectedAccount={connectedAccount}
            activeScene={activeScene}
            revealedScenes={revealedScenes}
            onFocusLayer={onFocusLayer}
            onJumpToConnect={onJumpToConnect}
            onReplay={handleReplay}
            onBackToHero={onBackToHero}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      </SectionErrorBoundary>
    </section>
  );
});
