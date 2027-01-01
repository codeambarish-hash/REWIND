import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Layers, Minimize2, RotateCcw } from 'lucide-react';
import { CobaltCubeScene } from './components/CobaltCubeScene';
import { CubeLayerPanel } from './components/CubeLayerPanel';
import { QuorumHeader } from './components/QuorumHeader';
import { RewindStorySection } from './components/RewindStorySection';
import { SectionErrorBoundary } from './components/SectionErrorBoundary';
import { useGitHubRewind } from './hooks/useGitHubRewind';
import { CUBE_LAYERS, type SlabIndex } from './scene/cubeMath';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { deriveRewindInsights } from './utils/rewindInsights';

const DeveloperIdentitySection = lazyWithRetry(() =>
  import('./components/DeveloperIdentitySection').then((mod) => ({
    default: mod.DeveloperIdentitySection,
  })),
);

const DeepAnalyticsSection = lazyWithRetry(() =>
  import('./components/DeepAnalyticsSection').then((mod) => ({
    default: mod.DeepAnalyticsSection,
  })),
);

const DeveloperStoryExperienceSection = lazyWithRetry(() =>
  import('./components/DeveloperStoryExperienceSection').then((mod) => ({
    default: mod.DeveloperStoryExperienceSection,
  })),
);

const RewindReportSection = lazyWithRetry(() =>
  import('./components/RewindReportSection').then((mod) => ({
    default: mod.RewindReportSection,
  })),
);

const RewindPlaceholderSection = lazyWithRetry(() =>
  import('./components/RewindPlaceholderSection').then((mod) => ({
    default: mod.RewindPlaceholderSection,
  })),
);

const DEFAULT_HINT = 'Hover to lift pieces · Click a layer to inspect · Drag to orbit';
const HOVER_HINT = 'Click any layer to highlight, expand, and inspect its 2026 GitHub data';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  return reduced;
}

export default function App() {
  const heroRef = useRef<HTMLElement | null>(null);
  const pointerGlowRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLParagraphElement | null>(null);
  const heroRectRef = useRef<DOMRect | null>(null);
  const pointerRafRef = useRef<number | null>(null);
  const pendingGlowRef = useRef({ x: 0, y: 0 });

  const [isSplit, setIsSplit] = useState(false);
  const [selectedLayer, setSelectedLayer] = useState<SlabIndex | null>(null);
  const [activeScene, setActiveScene] = useState(0);
  const [storyJumpToken, setStoryJumpToken] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);
  const [includeAiStory, setIncludeAiStory] = useState(true);
  const reducedMotion = usePrefersReducedMotion();

  const rewindState = useGitHubRewind();

  // Derive 2026 insights once and share across both CubeLayerPanel and RewindStorySection
  const insights = useMemo(
    () => (rewindState.report ? deriveRewindInsights(rewindState.report) : null),
    [rewindState.report],
  );

  // Cache hero bounding rect on resize/scroll instead of querying layout on every pointermove
  useEffect(() => {
    const updateRect = () => {
      heroRectRef.current = heroRef.current ? heroRef.current.getBoundingClientRect() : null;
    };
    updateRect();
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, { passive: true });
    return () => {
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect);
      if (pointerRafRef.current !== null) {
        cancelAnimationFrame(pointerRafRef.current);
      }
    };
  }, []);

  // GPU-composited translate3d pointer glow coalesced via rAF (zero background repaints, zero re-renders)
  const handleHeroPointerMove = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (reducedMotion || !pointerGlowRef.current) return;
      const rect = heroRectRef.current;
      if (!rect || rect.width === 0 || rect.height === 0) return;
      pendingGlowRef.current.x = event.clientX - rect.left;
      pendingGlowRef.current.y = event.clientY - rect.top;
      if (pointerRafRef.current !== null) return;
      pointerRafRef.current = requestAnimationFrame(() => {
        pointerRafRef.current = null;
        const glow = pointerGlowRef.current;
        if (!glow) return;
        glow.style.transform = `translate3d(${pendingGlowRef.current.x.toFixed(1)}px, ${pendingGlowRef.current.y.toFixed(1)}px, 0)`;
      });
    },
    [reducedMotion],
  );

  // Update hint copy directly via DOM ref so hovering the 3D cube triggers zero React re-renders
  const handleCubeHoverChange = useCallback((hovered: boolean) => {
    if (hintRef.current) {
      hintRef.current.textContent = hovered ? HOVER_HINT : DEFAULT_HINT;
    }
  }, []);

  const handleSelectLayer = useCallback((layer: SlabIndex | null) => {
    setSelectedLayer(layer);
    if (layer !== null) {
      setIsSplit(true);
    }
  }, []);

  const handleToggleSplit = useCallback(() => {
    setIsSplit((prev) => {
      const next = !prev;
      if (!next) setSelectedLayer(null);
      return next;
    });
  }, []);

  const handleResetCube = useCallback(() => {
    setIsSplit(false);
    setSelectedLayer(null);
    setResetSignal((prev) => prev + 1);
  }, []);

  const handleExplore = useCallback(() => {
    const target = document.getElementById('rewind-story');
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }, [reducedMotion]);

  const handleJumpToConnect = useCallback(() => {
    const target = document.getElementById('rewind-preview');
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }, [reducedMotion]);

  const handleOpenStoryScene = useCallback((sceneIndex: number) => {
    setActiveScene(sceneIndex);
    setStoryJumpToken((prev) => prev + 1);
  }, []);

  const handleReplayStory = useCallback(() => {
    setActiveScene(0);
    setStoryJumpToken((prev) => prev + 1);
    const target = document.getElementById('rewind-story');
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }, [reducedMotion]);

  const handleJumpToReport = useCallback(() => {
    const target = document.getElementById('rewind-report');
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }, [reducedMotion]);

  const handleBackToHero = useCallback(() => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [reducedMotion]);

  const expanded = isSplit || selectedLayer !== null;

  return (
    <div
      id="top"
      className="min-h-screen bg-[#03060E] text-[#F2F6FF]"
      data-cube-state={expanded ? 'split' : 'assembled'}
      data-selected-layer={selectedLayer !== null ? String(selectedLayer) : 'none'}
    >
      <QuorumHeader onExplore={handleExplore} />

      <main>
        {/* Full-viewport Quorum 3D Hero with Semantic 3-Layer Interactive Cube */}
        <section
          ref={heroRef}
          onPointerMove={handleHeroPointerMove}
          aria-labelledby="hero-title"
          className="quorum-atmosphere relative flex min-h-[100svh] w-full flex-col justify-between overflow-x-clip overflow-y-hidden pt-16"
        >
          {/* GPU-composited pointer-following radial cobalt light */}
          <div ref={pointerGlowRef} aria-hidden="true" className="quorum-pointer-glow z-[1]" />

          {/* Fine film grain atmospheric texture */}
          <div
            aria-hidden="true"
            className="quorum-grain pointer-events-none absolute inset-0 z-[2] opacity-[0.035]"
          />

          {/* Subtle horizontal horizon vignette for crisp depth */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-40 bg-gradient-to-t from-[#03060E] via-[#03060E]/60 to-transparent"
          />

          {/* Interactive 27-Piece Cobalt Glass 3D Centerpiece */}
          <div className="absolute inset-0 z-[4]">
            <CobaltCubeScene
              isSplit={expanded}
              selectedLayer={selectedLayer}
              onSelectLayer={handleSelectLayer}
              onToggleSplit={handleToggleSplit}
              resetSignal={resetSignal}
              reducedMotion={reducedMotion}
              onHoverChange={handleCubeHoverChange}
            />
          </div>

          {/* Foreground Quorum Editorial Typography OR Selected Layer Panel */}
          <div className="pointer-events-none relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-end px-5 pb-6 pt-[19.5rem] sm:px-8 sm:pt-[23rem] lg:justify-center lg:px-12 lg:py-16">
            {selectedLayer !== null ? (
              <div className="pointer-events-auto">
                <CubeLayerPanel
                  selectedLayer={selectedLayer}
                  onSelectLayer={handleSelectLayer}
                  report={rewindState.report}
                  insights={insights}
                  connected={Boolean(rewindState.status?.connected)}
                  onJumpToConnect={handleJumpToConnect}
                  onOpenStoryScene={handleOpenStoryScene}
                  reducedMotion={reducedMotion}
                />
              </div>
            ) : (
              <div className="pointer-events-auto max-w-[680px]">
                {/* Quiet unboxed metadata line */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#8FA3C4] sm:text-sm">
                  <span className="font-mono text-[#BFD4F7]">codeambarish-hash</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Jan 1 – Dec 31, 2026</span>
                </div>

                {/* Wide bold display headline */}
                <h1
                  id="hero-title"
                  className="quorum-headline mt-3.5 text-[clamp(2.45rem,7.2vw,6.1rem)] font-extrabold text-[#F2F6FF] lg:mt-5"
                >
                  <span className="block">GITHUB</span>
                  <span className="block">REWIND</span>
                  <span className="quorum-year block tabular-nums">2026</span>
                </h1>

                <p className="mt-4 max-w-md text-sm leading-relaxed text-[#A8BAD8] sm:text-base lg:mt-6 lg:text-lg">
                  One year. Countless contributions. Your GitHub story.
                </p>

                {/* Primary CTA */}
                <div className="mt-5 flex flex-wrap items-center gap-4 lg:mt-8">
                  <button
                    type="button"
                    onClick={handleExplore}
                    className="quorum-cta inline-flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-md px-6 py-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] lg:min-h-[48px] lg:px-7 lg:py-3.5"
                  >
                    Explore My Rewind
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Minimalist bottom control strip for accessible 3D cube layer selection */}
          <div className="pointer-events-none relative z-20 mx-auto w-full max-w-[1440px] px-5 pb-6 sm:px-8 lg:px-12">
            <div className="flex flex-col items-center justify-between gap-3 md:flex-row">
              <p ref={hintRef} className="text-center text-xs text-[#7F94B8] md:text-left">
                {DEFAULT_HINT}
              </p>

              <div
                role="group"
                aria-label="3D cube controls"
                className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-lg border border-white/[0.11] bg-[#070D1B]/90 p-1"
              >
                {CUBE_LAYERS.map((layer) => {
                  const active = selectedLayer === layer.slabIndex;
                  return (
                    <button
                      key={layer.slabIndex}
                      type="button"
                      onClick={() => handleSelectLayer(active ? null : layer.slabIndex)}
                      aria-pressed={active}
                      className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                        active
                          ? 'bg-[#1D5BFF] text-white'
                          : 'text-[#C2D4F2] hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <span className="font-mono text-[10px] opacity-80">L{layer.layerNumber}</span>
                      <span className="hidden sm:inline">
                        {layer.layerNumber === 1
                          ? 'Commits'
                          : layer.layerNumber === 2
                            ? 'PRs & Reviews'
                            : 'Issues & Repos'}
                      </span>
                    </button>
                  );
                })}

                <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-white/[0.12]" />

                <button
                  type="button"
                  onClick={handleToggleSplit}
                  aria-pressed={expanded}
                  className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF] ${
                    expanded && selectedLayer === null
                      ? 'bg-[#1D5BFF] text-white'
                      : 'text-[#DCE7FA] hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {expanded ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Reassemble</span>
                    </>
                  ) : (
                    <>
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Split Slabs</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleResetCube}
                  aria-label="Reset cube angle and formation"
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#9FB3D4] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Reset</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Phase 4 — Cinematic 8-Chapter Rewind Story powered by live 2026 GitHub data */}
        <RewindStorySection
          report={rewindState.report}
          insights={insights}
          connected={Boolean(rewindState.status?.connected)}
          connectedAccount={rewindState.status?.account ?? null}
          activeScene={activeScene}
          jumpToken={storyJumpToken}
          onSceneChange={setActiveScene}
          onFocusLayer={handleSelectLayer}
          onJumpToConnect={handleJumpToConnect}
          onBackToHero={handleBackToHero}
          reducedMotion={reducedMotion}
        />

        {/* Lazy-loaded Phase 5 — Developer Identity & Personalized GitHub Insights */}
        <SectionErrorBoundary
          sectionId="developer-identity"
          sectionLabel="Developer Identity & Verified Insights"
        >
          <Suspense
            fallback={
              <section
                id="developer-identity"
                aria-busy="true"
                className="relative z-10 min-h-[280px] scroll-mt-16 border-t border-white/[0.08] bg-[#03060E]"
              />
            }
          >
            <DeveloperIdentitySection
              report={rewindState.report}
              insights={insights}
              connected={Boolean(rewindState.status?.connected)}
              connectedAccount={rewindState.status?.account ?? null}
              onJumpToConnect={handleJumpToConnect}
              reducedMotion={reducedMotion}
            />
          </Suspense>
        </SectionErrorBoundary>

        {/* Lazy-loaded Phase 7 — Advanced GitHub Intelligence & Deep Analytics */}
        <SectionErrorBoundary
          sectionId="deep-analytics"
          sectionLabel="Advanced GitHub Intelligence & Deep Analytics"
        >
          <Suspense
            fallback={
              <section
                id="deep-analytics"
                aria-busy="true"
                className="relative z-10 min-h-[280px] scroll-mt-16 border-t border-white/[0.08] bg-[#03060E]"
              />
            }
          >
            <DeepAnalyticsSection
              report={rewindState.report}
              connected={Boolean(rewindState.status?.connected)}
              onJumpToConnect={handleJumpToConnect}
            />
          </Suspense>
        </SectionErrorBoundary>

        {/* Lazy-loaded Phase 8 — AI-Powered Developer Story & Ultimate Yearbook */}
        <SectionErrorBoundary
          sectionId="ai-developer-story"
          sectionLabel="Developer Story & Yearbook"
        >
          <Suspense
            fallback={
              <section
                id="ai-developer-story"
                aria-busy="true"
                className="relative z-10 min-h-[280px] scroll-mt-16 border-t border-white/[0.08] bg-[#03060E]"
              />
            }
          >
            <DeveloperStoryExperienceSection
              report={rewindState.report}
              insights={insights}
              connected={Boolean(rewindState.status?.connected)}
              connectedAccount={rewindState.status?.account ?? null}
              includeAiStory={includeAiStory}
              onToggleIncludeAiStory={setIncludeAiStory}
              onReplayStory={handleReplayStory}
              onJumpToReport={handleJumpToReport}
              onJumpToConnect={handleJumpToConnect}
              reducedMotion={reducedMotion}
            />
          </Suspense>
        </SectionErrorBoundary>

        {/* Lazy-loaded Phase 6 — Complete Report, PDF/PNG Export & Sharing */}
        <SectionErrorBoundary
          sectionId="rewind-report"
          sectionLabel="Complete Report, Export & Sharing"
        >
          <Suspense
            fallback={
              <section
                id="rewind-report"
                aria-busy="true"
                className="relative z-10 min-h-[280px] scroll-mt-16 border-t border-white/[0.08] bg-[#040814]"
              />
            }
          >
            <RewindReportSection
              report={rewindState.report}
              insights={insights}
              connected={Boolean(rewindState.status?.connected)}
              connectedAccount={rewindState.status?.account ?? null}
              includeAiStory={includeAiStory}
              onToggleIncludeAiStory={setIncludeAiStory}
              onJumpToConnect={handleJumpToConnect}
            />
          </Suspense>
        </SectionErrorBoundary>

        {/* Lazy-loaded Phase 2 — GitHub OAuth, Validation Summary & Full-Width Heatmap */}
        <SectionErrorBoundary
          sectionId="rewind-preview"
          sectionLabel="GitHub Data Scope & Verification"
        >
          <Suspense
            fallback={
              <section
                id="rewind-preview"
                aria-busy="true"
                className="relative z-10 min-h-[320px] scroll-mt-16 border-t border-white/[0.08] bg-[#040814]"
              />
            }
          >
            <RewindPlaceholderSection
              isSplit={expanded}
              onToggleSplit={handleToggleSplit}
              onBackToHero={handleBackToHero}
              rewindState={rewindState}
            />
          </Suspense>
        </SectionErrorBoundary>
      </main>

      <footer className="border-t border-white/[0.07] bg-[#03060E]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-5 py-8 text-xs text-[#7F94B8] sm:flex-row sm:items-center sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-medium text-[#C2D2EC]">GitHub Rewind 2026</span>
            <span aria-hidden="true">·</span>
            <span>codeambarish-hash</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Jan 1 – Dec 31, 2026</span>
          </div>

          <a
            href="https://github.com/codeambarish-hash"
            target="_blank"
            rel="noreferrer"
            className="text-[#9FB3D4] transition-colors hover:text-[#F2F6FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F8BFF]"
          >
            View GitHub Profile
          </a>
        </div>
      </footer>
    </div>
  );
}
