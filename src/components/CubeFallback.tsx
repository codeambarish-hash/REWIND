import { useEffect, useRef } from 'react';
import type { SlabIndex } from '../scene/cubeMath';
import { createCubeHaptics, type CubeHapticsController } from '../scene/cubeHaptics';

interface CubeFallbackProps {
  isSplit: boolean;
  onToggleSplit: () => void;
  selectedLayer?: SlabIndex | null;
  reducedMotion?: boolean;
}

/**
 * Graceful non-WebGL architectural SVG fallback representing the 3x3x3 cobalt glass formation.
 */
export function CubeFallback({
  isSplit,
  onToggleSplit,
  selectedLayer = null,
  reducedMotion = false,
}: CubeFallbackProps) {
  const expanded = isSplit || selectedLayer !== null;
  const slabOffsets = expanded ? [26, 0, -26] : [0, 0, 0];
  const hapticsRef = useRef<CubeHapticsController | null>(null);

  useEffect(() => {
    const haptics = createCubeHaptics({ reducedMotion, initialExpanded: expanded });
    hapticsRef.current = haptics;
    return () => {
      haptics.dispose();
      hapticsRef.current = null;
    };
  }, []);

  useEffect(() => {
    hapticsRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    hapticsRef.current?.syncExpandedState(expanded);
  }, [expanded]);

  const handleToggle = () => {
    hapticsRef.current?.syncExpandedState(!expanded);
    onToggleSplit();
  };

  return (
    <div
      className="flex h-full w-full items-center justify-center"
      data-testid="cube-webgl-fallback"
      data-cube-state={expanded ? 'split' : 'assembled'}
      data-selected-layer={selectedLayer !== null ? String(selectedLayer) : 'none'}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-label={expanded ? 'Reassemble cobalt cube slabs' : 'Separate cobalt cube into three slabs'}
        className="group relative flex h-72 w-72 cursor-pointer items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#4F8BFF] md:h-96 md:w-96 lg:ml-[34%]"
      >
        <div
          aria-hidden="true"
          className="absolute inset-8 rounded-full opacity-60 transition-opacity duration-300 group-hover:opacity-90"
          style={{
            background:
              'radial-gradient(circle, rgba(29,91,255,0.42) 0%, rgba(11,36,102,0.16) 45%, transparent 72%)',
          }}
        />
        <svg
          viewBox="0 0 280 280"
          className="relative h-full w-full overflow-visible"
          role="img"
          aria-label="Stylized isometric 3 by 3 by 3 cobalt glass cube illustration"
        >
          <defs>
            <linearGradient id="cobaltTop" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9BC4FF" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#1D5BFF" stopOpacity="0.52" />
            </linearGradient>
            <linearGradient id="cobaltLeft" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#2A6BFF" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#071B54" stopOpacity="0.78" />
            </linearGradient>
            <linearGradient id="cobaltRight" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1342C6" stopOpacity="0.64" />
              <stop offset="100%" stopColor="#040D2A" stopOpacity="0.88" />
            </linearGradient>
          </defs>

          {[0, 1, 2].map((slabIndex) => (
            <g
              key={slabIndex}
              style={{
                transform: `translateY(${slabOffsets[slabIndex]}px)`,
                opacity: selectedLayer === null || selectedLayer === slabIndex ? 1 : 0.34,
                transition:
                  'transform 520ms cubic-bezier(0.16, 1, 0.3, 1), opacity 380ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {[-1, 0, 1].map((gx) =>
                [-1, 0, 1].map((gz) => {
                  const gy = slabIndex - 1;
                  const isoX = 140 + (gx - gz) * 28;
                  const isoY = 140 + (gx + gz) * 16 - gy * 32;
                  const key = `${slabIndex}-${gx}-${gz}`;
                  return (
                    <g key={key} transform={`translate(${isoX}, ${isoY})`}>
                      <polygon
                        points="0,-16 24,-4 0,8 -24,-4"
                        fill="url(#cobaltTop)"
                        stroke="#CBE0FF"
                        strokeOpacity="0.45"
                        strokeWidth="0.9"
                      />
                      <polygon
                        points="-24,-4 0,8 0,32 -24,20"
                        fill="url(#cobaltLeft)"
                        stroke="#7FAFFF"
                        strokeOpacity="0.3"
                        strokeWidth="0.8"
                      />
                      <polygon
                        points="24,-4 0,8 0,32 24,20"
                        fill="url(#cobaltRight)"
                        stroke="#4F8BFF"
                        strokeOpacity="0.28"
                        strokeWidth="0.8"
                      />
                    </g>
                  );
                }),
              )}
            </g>
          ))}
        </svg>
      </button>
    </div>
  );
}
