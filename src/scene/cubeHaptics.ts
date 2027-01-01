export type HapticEvent =
  | 'enter'
  | 'hover'
  | 'blockChange'
  | 'click'
  | 'split'
  | 'reassemble';

export type HapticPlatform = 'android' | 'ios' | 'desktop' | 'unknown';

export type HapticPattern = number | readonly number[];

/**
 * Tactile cobalt-glass vibration profiles (milliseconds).
 * Tuned to feel like crisp, subtle glass taps rather than sustained notifications.
 */
export const HAPTIC_PATTERNS: Record<HapticEvent, HapticPattern> = {
  enter: 8,
  hover: 5,
  blockChange: 6,
  click: 16,
  split: [18, 42, 12],
  reassemble: 14,
};

/**
 * Per-event cooldowns prevent buzzing during rapid hover sweeps or overlapping events.
 */
export const HAPTIC_COOLDOWNS_MS: Record<HapticEvent, number> = {
  enter: 220,
  hover: 90,
  blockChange: 75,
  click: 110,
  split: 240,
  reassemble: 220,
};

/** Trailing debounce window for block-to-block hover ticks during fast pointer sweeps. */
export const BLOCK_CHANGE_DEBOUNCE_MS = 38;

/** Global minimum gap between low-priority pointer/hover pulses. */
export const LOW_PRIORITY_MIN_GAP_MS = 65;

const LOW_PRIORITY_EVENTS = new Set<HapticEvent>(['enter', 'hover', 'blockChange']);

export interface NavigatorVibrationLike {
  vibrate?: (pattern: number | number[]) => boolean;
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
}

export interface CubeHapticsOptions {
  /** Initial reduced-motion preference (when true, all vibration is suppressed). */
  reducedMotion?: boolean;
  /** Initial expanded state of the cube so mount never triggers a false transition pulse. */
  initialExpanded?: boolean;
  /** Optional injectable navigator for deterministic unit tests. */
  navigatorRef?: NavigatorVibrationLike | null;
  /** Optional injectable monotonic clock (ms) for deterministic unit tests. */
  now?: () => number;
  /** Optional listener invoked only when a haptic event actually fires (e.g. data-attribute update). */
  onFire?: (event: HapticEvent) => void;
  /** Optional timer adapters for deterministic unit tests. */
  setTimeoutFn?: (cb: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeoutFn?: (handle: ReturnType<typeof setTimeout>) => void;
}

export interface CubeHapticsController {
  readonly supported: boolean;
  readonly platform: HapticPlatform;
  setReducedMotion: (reduced: boolean) => void;
  handlePointerHover: (isHovered: boolean, pieceIndex: number | null) => void;
  handleBlockClick: () => boolean;
  syncExpandedState: (isExpanded: boolean) => boolean;
  trigger: (event: HapticEvent) => boolean;
  cancel: () => void;
  dispose: () => void;
}

/**
 * Classifies the client platform without assuming vibration support from UA alone.
 * Actual emission always depends on strict feature detection (`typeof nav.vibrate === 'function'`).
 */
export function detectHapticPlatform(
  nav: NavigatorVibrationLike | null | undefined = getDefaultNavigator(),
): HapticPlatform {
  if (!nav) return 'unknown';
  const ua = typeof nav.userAgent === 'string' ? nav.userAgent : '';
  const platform = typeof nav.platform === 'string' ? nav.platform : '';
  const maxTouchPoints = typeof nav.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0;

  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua) || (/macintel/i.test(platform) && maxTouchPoints > 1)) {
    return 'ios';
  }
  if (ua.length > 0 || platform.length > 0) return 'desktop';
  return 'unknown';
}

/**
 * Strict feature detection for the browser Vibration API.
 * Never assumes desktop or iOS browsers support physical vibration.
 */
export function isVibrationSupported(
  nav: NavigatorVibrationLike | null | undefined = getDefaultNavigator(),
): boolean {
  if (!nav || typeof nav.vibrate !== 'function') return false;
  const platform = detectHapticPlatform(nav);
  // iOS Safari never exposes hardware vibration, and desktop Chromium ships a non-actuating stub.
  if (platform === 'ios' || platform === 'desktop') return false;
  return true;
}

function getDefaultNavigator(): NavigatorVibrationLike | null {
  if (typeof navigator === 'undefined') return null;
  return navigator as NavigatorVibrationLike;
}

function toMutablePattern(pattern: HapticPattern): number | number[] {
  return typeof pattern === 'number' ? pattern : [...pattern];
}

/**
 * Lightweight, zero-render, zero-RAF haptic controller for the 27-piece 3D cobalt cube.
 * Handles feature detection, platform gating, reduced-motion respect, debouncing,
 * cooldown throttling, and deduplication across overlapping pointer/state events.
 */
export function createCubeHaptics(options: CubeHapticsOptions = {}): CubeHapticsController {
  const nav = options.navigatorRef !== undefined ? options.navigatorRef : getDefaultNavigator();
  const now = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const setTimer = options.setTimeoutFn ?? ((cb, ms) => globalThis.setTimeout(cb, ms));
  const clearTimer = options.clearTimeoutFn ?? ((id) => globalThis.clearTimeout(id));
  const onFire = options.onFire;

  const platform = detectHapticPlatform(nav);
  const supported = isVibrationSupported(nav);

  let reducedMotion = Boolean(options.reducedMotion);
  let disposed = false;
  let lastExpandedState = Boolean(options.initialExpanded);
  let isCurrentlyHovered = false;
  let lastHoveredPiece: number | null = null;
  let pendingHoverTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingHoverPiece: number | null = null;
  let lastFiredAt = -Infinity;
  const lastEventAt: Partial<Record<HapticEvent, number>> = {};

  const clearPendingHover = () => {
    if (pendingHoverTimer !== null) {
      clearTimer(pendingHoverTimer);
      pendingHoverTimer = null;
    }
    pendingHoverPiece = null;
  };

  const invokeVibrate = (pattern: number | number[]): boolean => {
    if (!supported || !nav || typeof nav.vibrate !== 'function') return false;
    try {
      return nav.vibrate(pattern) !== false;
    } catch {
      return false;
    }
  };

  const cancel = () => {
    clearPendingHover();
    if (!supported || !nav || typeof nav.vibrate !== 'function') return;
    try {
      nav.vibrate(0);
    } catch {
      // Ignore host errors when cancelling vibration
    }
  };

  const trigger = (event: HapticEvent): boolean => {
    if (disposed || reducedMotion) return false;

    const timestamp = now();
    const prevEventTime = lastEventAt[event] ?? -Infinity;
    if (timestamp - prevEventTime < HAPTIC_COOLDOWNS_MS[event]) {
      return false;
    }

    if (LOW_PRIORITY_EVENTS.has(event) && timestamp - lastFiredAt < LOW_PRIORITY_MIN_GAP_MS) {
      return false;
    }

    // Intentional high-priority pulses cancel any queued hover tick so patterns never collide
    if (!LOW_PRIORITY_EVENTS.has(event)) {
      clearPendingHover();
    }

    lastEventAt[event] = timestamp;
    lastFiredAt = timestamp;

    const didVibrate = invokeVibrate(toMutablePattern(HAPTIC_PATTERNS[event]));
    if (didVibrate) {
      onFire?.(event);
    }
    return didVibrate;
  };

  const handlePointerHover = (isHovered: boolean, pieceIndex: number | null) => {
    if (disposed) return;

    // Leaving the cube clears pending ticks and resets hover tracking silently
    if (!isHovered) {
      clearPendingHover();
      isCurrentlyHovered = false;
      lastHoveredPiece = null;
      return;
    }

    const validPiece =
      typeof pieceIndex === 'number' && pieceIndex >= 0 && pieceIndex < 27 ? pieceIndex : null;

    // Entering the cube volume: emit a single subtle arrival pulse (no duplicate hover buzz)
    if (!isCurrentlyHovered) {
      isCurrentlyHovered = true;
      lastHoveredPiece = validPiece;
      clearPendingHover();
      trigger('enter');
      return;
    }

    // Same block or no block hit: emit nothing
    if (validPiece === null || validPiece === lastHoveredPiece) {
      return;
    }

    const eventType: HapticEvent = lastHoveredPiece === null ? 'hover' : 'blockChange';
    lastHoveredPiece = validPiece;

    // Already queued for this exact piece
    if (pendingHoverPiece === validPiece) return;

    clearPendingHover();
    pendingHoverPiece = validPiece;

    // Trailing debounce ensures rapid scrubbing across many blocks yields one crisp tick
    pendingHoverTimer = setTimer(() => {
      pendingHoverTimer = null;
      const settledPiece = pendingHoverPiece;
      pendingHoverPiece = null;
      if (disposed || reducedMotion || !isCurrentlyHovered || settledPiece !== lastHoveredPiece) {
        return;
      }
      trigger(eventType);
    }, BLOCK_CHANGE_DEBOUNCE_MS);
  };

  const handleBlockClick = (): boolean => {
    if (disposed) return false;
    return trigger('click');
  };

  const syncExpandedState = (isExpanded: boolean): boolean => {
    if (disposed) return false;
    if (isExpanded === lastExpandedState) return false;
    lastExpandedState = isExpanded;
    return trigger(isExpanded ? 'split' : 'reassemble');
  };

  const setReducedMotion = (reduced: boolean) => {
    reducedMotion = Boolean(reduced);
    if (reducedMotion) {
      cancel();
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancel();
  };

  return {
    supported,
    platform,
    setReducedMotion,
    handlePointerHover,
    handleBlockClick,
    syncExpandedState,
    trigger,
    cancel,
    dispose,
  };
}
