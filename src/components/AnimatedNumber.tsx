import { memo, useEffect, useRef } from 'react';
import type { TrackedMetric } from '../../server/githubTypes';

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

interface AnimatedNumberProps {
  metric?: TrackedMetric<number> | null;
  value?: number | null;
  reducedMotion: boolean;
  className?: string;
  durationMs?: number;
}

/**
 * Smoothly animates verified numeric values directly via DOM textContent
 * (zero React re-renders per frame, single shared Intl.NumberFormat).
 * Never fabricates values or turns unavailable (null) into zero.
 */
export const AnimatedNumber = memo(function AnimatedNumber({
  metric,
  value,
  reducedMotion,
  className = '',
  durationMs = 650,
}: AnimatedNumberProps) {
  const isUnavailable = metric
    ? metric.availability === 'unavailable' || metric.value === null
    : value === undefined || value === null;
  const target = metric ? metric.value ?? 0 : value ?? 0;

  const valueRef = useRef<HTMLSpanElement | null>(null);
  const currentValueRef = useRef<number>(reducedMotion || durationMs <= 0 ? target : 0);

  useEffect(() => {
    const el = valueRef.current;
    if (!el || isUnavailable) return;

    if (reducedMotion || durationMs <= 0) {
      currentValueRef.current = target;
      el.textContent = NUMBER_FORMATTER.format(target);
      return;
    }

    let rafId = 0;
    const startValue = currentValueRef.current;
    const startTime = performance.now();

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startValue + (target - startValue) * eased);
      if (next !== currentValueRef.current) {
        currentValueRef.current = next;
        el.textContent = NUMBER_FORMATTER.format(next);
      }
      if (progress < 1) {
        rafId = requestAnimationFrame(frame);
      } else if (currentValueRef.current !== target) {
        currentValueRef.current = target;
        el.textContent = NUMBER_FORMATTER.format(target);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [target, isUnavailable, reducedMotion, durationMs]);

  if (isUnavailable) {
    return (
      <span
        className={`inline-block font-mono text-lg font-medium tracking-normal text-[#7F94B8] sm:text-xl ${className}`}
      >
        Unavailable
      </span>
    );
  }

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      <span ref={valueRef}>
        {NUMBER_FORMATTER.format(reducedMotion || durationMs <= 0 ? target : currentValueRef.current)}
      </span>
      {metric?.availability === 'partial' ? (
        <span className="ml-2 font-sans text-xs font-medium text-[#7BA9FF]">(partial)</span>
      ) : null}
    </span>
  );
});
