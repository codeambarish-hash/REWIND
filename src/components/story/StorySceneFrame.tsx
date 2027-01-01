import { memo, type ReactNode } from 'react';
import type { StoryChapterMeta } from './storyChapters';

interface StorySceneFrameProps {
  chapter: StoryChapterMeta;
  isRevealed: boolean;
  isActive: boolean;
  accentPosition?: 'right' | 'left' | 'center';
  showHairlineTop?: boolean;
  children: ReactNode;
}

/**
 * Full-screen cinematic documentary chapter container with compositor-only scroll reveal
 * and a lightweight inline cobalt wireframe prism echoing the 27-piece 3D cube.
 */
export const StorySceneFrame = memo(function StorySceneFrame({
  chapter,
  isRevealed,
  isActive,
  accentPosition = 'right',
  showHairlineTop = true,
  children,
}: StorySceneFrameProps) {
  const glowStyle =
    accentPosition === 'left'
      ? 'radial-gradient(760px circle at 14% 48%, rgba(29, 91, 255, 0.14), transparent 64%)'
      : accentPosition === 'center'
        ? 'radial-gradient(880px circle at 50% 42%, rgba(29, 91, 255, 0.18), rgba(11, 36, 102, 0.08) 44%, transparent 72%)'
        : 'radial-gradient(780px circle at 84% 44%, rgba(29, 91, 255, 0.14), transparent 64%)';

  const prismPlacement =
    accentPosition === 'left'
      ? 'left-4 top-1/2 -translate-y-1/2'
      : accentPosition === 'center'
        ? 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.14]'
        : 'right-4 top-1/2 -translate-y-1/2';

  return (
    <article
      id={chapter.id}
      data-story-scene={String(chapter.index)}
      data-chapter-active={isActive ? 'true' : 'false'}
      data-chapter-revealed={isRevealed ? 'true' : 'false'}
      aria-labelledby={`${chapter.id}-heading`}
      className={`quorum-chapter relative flex min-h-[calc(100svh-8.5rem)] w-full scroll-mt-28 flex-col justify-center overflow-x-clip py-14 sm:py-16 lg:py-20 ${
        showHairlineTop ? 'border-t border-white/[0.07]' : ''
      }`}
    >
      {/* Subtle chapter-specific atmospheric lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: glowStyle }}
      />

      {/* Lightweight isometric cobalt prism silhouette (zero WebGL cost) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 240 240"
        className={`pointer-events-none absolute hidden h-[300px] w-[300px] text-[#4F8BFF] lg:block lg:opacity-[0.11] xl:h-[360px] xl:w-[360px] ${prismPlacement}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="0.9"
      >
        <polygon points="120,24 206,72 206,168 120,216 34,168 34,72" strokeOpacity="0.85" />
        <line x1="120" y1="24" x2="120" y2="120" strokeOpacity="0.55" />
        <line x1="206" y1="72" x2="120" y2="120" strokeOpacity="0.55" />
        <line x1="34" y1="72" x2="120" y2="120" strokeOpacity="0.55" />
        <line x1="120" y1="120" x2="120" y2="216" strokeOpacity="0.35" />
        <polygon points="120,56 178,88 178,152 120,184 62,152 62,88" strokeOpacity="0.32" />
      </svg>

      {/* Reveal container uses transform + opacity only */}
      <div
        className={`relative z-10 mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 quorum-chapter-reveal ${
          isRevealed ? 'is-revealed' : ''
        }`}
      >
        {children}
      </div>
    </article>
  );
});
