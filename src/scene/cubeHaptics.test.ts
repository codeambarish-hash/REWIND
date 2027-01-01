import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BLOCK_CHANGE_DEBOUNCE_MS,
  HAPTIC_COOLDOWNS_MS,
  HAPTIC_PATTERNS,
  createCubeHaptics,
  detectHapticPlatform,
  isVibrationSupported,
  type HapticEvent,
} from './cubeHaptics.ts';

function createFakeClock(start = 1000) {
  let time = start;
  let nextId = 1;
  const timers = new Map<number, { runAt: number; cb: () => void }>();

  const now = () => time;
  const setTimeoutFn = (cb: () => void, ms: number) => {
    const id = nextId++;
    timers.set(id, { runAt: time + ms, cb });
    return id as unknown as ReturnType<typeof setTimeout>;
  };
  const clearTimeoutFn = (handle: ReturnType<typeof setTimeout>) => {
    timers.delete(handle as unknown as number);
  };
  const advance = (ms: number) => {
    time += ms;
    while (true) {
      let earliestId: number | null = null;
      let earliestAt = Infinity;
      for (const [id, entry] of timers.entries()) {
        if (entry.runAt <= time && entry.runAt < earliestAt) {
          earliestAt = entry.runAt;
          earliestId = id;
        }
      }
      if (earliestId === null) break;
      const entry = timers.get(earliestId);
      timers.delete(earliestId);
      entry?.cb();
    }
  };

  return { now, setTimeoutFn, clearTimeoutFn, advance, pendingCount: () => timers.size };
}

function createAndroidNav(vibrateReturn = true) {
  const calls: Array<number | number[]> = [];
  return {
    calls,
    nav: {
      userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Mobile Safari/537.36',
      platform: 'Linux armv81',
      maxTouchPoints: 5,
      vibrate(pattern: number | number[]) {
        calls.push(pattern);
        return vibrateReturn;
      },
    },
  };
}

describe('cubeHaptics platform detection & feature detection', () => {
  it('enables vibration on Android when navigator.vibrate is present', () => {
    const { nav } = createAndroidNav();
    assert.equal(detectHapticPlatform(nav), 'android');
    assert.equal(isVibrationSupported(nav), true);
  });

  it('gracefully disables vibration on iOS even if a stub exists', () => {
    const iosNav = {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
      platform: 'iPhone',
      maxTouchPoints: 5,
      vibrate: () => true,
    };
    const ipadDesktopUaNav = {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      platform: 'MacIntel',
      maxTouchPoints: 5,
      vibrate: () => true,
    };
    assert.equal(detectHapticPlatform(iosNav), 'ios');
    assert.equal(isVibrationSupported(iosNav), false);
    assert.equal(detectHapticPlatform(ipadDesktopUaNav), 'ios');
    assert.equal(isVibrationSupported(ipadDesktopUaNav), false);
  });

  it('handles desktop browsers with or without a navigator.vibrate stub safely', () => {
    const desktopNav = {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      platform: 'Win32',
      maxTouchPoints: 0,
    };
    const desktopStubNav = {
      ...desktopNav,
      vibrate: () => true,
    };
    assert.equal(detectHapticPlatform(desktopNav), 'desktop');
    assert.equal(isVibrationSupported(desktopNav), false);
    assert.equal(isVibrationSupported(desktopStubNav), false);

    const haptics = createCubeHaptics({ navigatorRef: desktopStubNav });
    assert.equal(haptics.supported, false);
    assert.equal(haptics.handleBlockClick(), false);
    assert.equal(haptics.syncExpandedState(true), false);
    haptics.handlePointerHover(true, 4);
    haptics.handlePointerHover(true, 5);
    haptics.handlePointerHover(false, null);
    haptics.dispose();
  });

  it('handles throwing navigator.vibrate gracefully without crashing', () => {
    const haptics = createCubeHaptics({
      navigatorRef: {
        userAgent: 'Android 14',
        vibrate: () => {
          throw new Error('blocked');
        },
      },
    });
    assert.equal(haptics.handleBlockClick(), false);
    haptics.dispose();
  });
});

describe('cubeHaptics interaction patterns & throttling', () => {
  it('emits subtle enter pulse once on arrival and stays silent when leaving or dwelling on same block', () => {
    const clock = createFakeClock();
    const { nav, calls } = createAndroidNav();
    const fired: HapticEvent[] = [];
    const haptics = createCubeHaptics({
      navigatorRef: nav,
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
      onFire: (e) => fired.push(e),
    });

    // Entering directly onto piece 0 triggers only 'enter' (no duplicate 'hover')
    haptics.handlePointerHover(true, 0);
    clock.advance(100);
    assert.deepEqual(fired, ['enter']);
    assert.deepEqual(calls, [HAPTIC_PATTERNS.enter]);

    // Dwelling on piece 0 emits nothing additional
    haptics.handlePointerHover(true, 0);
    haptics.handlePointerHover(true, 0);
    clock.advance(300);
    assert.deepEqual(fired, ['enter']);

    // Leaving is silent and clears state so re-entry pulses again
    haptics.handlePointerHover(false, null);
    clock.advance(300);
    assert.deepEqual(fired, ['enter']);

    haptics.handlePointerHover(true, 1);
    assert.deepEqual(fired, ['enter', 'enter']);
  });

  it('supports discrete hover ticks across all 27 cube pieces (0..26) only when piece changes', () => {
    const clock = createFakeClock();
    const { nav, calls } = createAndroidNav();
    const fired: HapticEvent[] = [];
    const haptics = createCubeHaptics({
      navigatorRef: nav,
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
      onFire: (e) => fired.push(e),
    });

    // Enter piece 0
    haptics.handlePointerHover(true, 0);
    clock.advance(HAPTIC_COOLDOWNS_MS.enter);

    // Move deliberately across pieces 1..26
    for (let piece = 1; piece < 27; piece += 1) {
      haptics.handlePointerHover(true, piece);
      clock.advance(HAPTIC_COOLDOWNS_MS.blockChange + BLOCK_CHANGE_DEBOUNCE_MS);
    }

    assert.equal(fired[0], 'enter');
    assert.equal(fired.length, 27);
    assert.equal(fired.slice(1).every((e) => e === 'blockChange'), true);
    assert.equal(calls.length, 27);
  });

  it('debounces rapid pointer sweeps so only the settled piece produces one tick', () => {
    const clock = createFakeClock();
    const { nav, calls } = createAndroidNav();
    const fired: HapticEvent[] = [];
    const haptics = createCubeHaptics({
      navigatorRef: nav,
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
      onFire: (e) => fired.push(e),
    });

    haptics.handlePointerHover(true, 0);
    clock.advance(120);

    // Rapid sweep across 8 blocks within 14ms total (faster than debounce window)
    for (let i = 1; i <= 8; i += 1) {
      haptics.handlePointerHover(true, i);
      clock.advance(2);
    }
    assert.equal(calls.length, 1);

    clock.advance(BLOCK_CHANGE_DEBOUNCE_MS + 10);
    assert.deepEqual(fired, ['enter', 'blockChange']);
    assert.equal(calls.length, 2);
  });

  it('emits stronger short click pulse and cancels pending hover tick to avoid overlap', () => {
    const clock = createFakeClock();
    const { nav, calls } = createAndroidNav();
    const fired: HapticEvent[] = [];
    const haptics = createCubeHaptics({
      navigatorRef: nav,
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
      onFire: (e) => fired.push(e),
    });

    haptics.handlePointerHover(true, 0);
    clock.advance(100);
    haptics.handlePointerHover(true, 5); // queued debounce tick
    assert.equal(clock.pendingCount(), 1);

    assert.equal(haptics.handleBlockClick(), true);
    assert.equal(clock.pendingCount(), 0);
    clock.advance(200);
    assert.deepEqual(fired, ['enter', 'click']);
    assert.deepEqual(calls[1], HAPTIC_PATTERNS.click);
  });

  it('emits distinctive double-pulse on split, soft pulse on reassembly, and deduplicates repeat syncs', () => {
    const clock = createFakeClock();
    const { nav, calls } = createAndroidNav();
    const fired: HapticEvent[] = [];
    const haptics = createCubeHaptics({
      navigatorRef: nav,
      initialExpanded: false,
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
      onFire: (e) => fired.push(e),
    });

    // Initial unchanged sync emits nothing
    assert.equal(haptics.syncExpandedState(false), false);

    // Split emits distinctive double pulse exactly once
    assert.equal(haptics.syncExpandedState(true), true);
    assert.equal(haptics.syncExpandedState(true), false);
    assert.deepEqual(calls[0], HAPTIC_PATTERNS.split);
    assert.equal(Array.isArray(calls[0]) && calls[0].length === 3, true);

    // Reassemble emits soft confirmation pulse exactly once
    clock.advance(300);
    assert.equal(haptics.syncExpandedState(false), true);
    assert.equal(haptics.syncExpandedState(false), false);
    assert.deepEqual(calls[1], HAPTIC_PATTERNS.reassemble);
    assert.deepEqual(fired, ['split', 'reassemble']);
  });

  it('respects prefers-reduced-motion and cleans up pending timers on dispose', () => {
    const clock = createFakeClock();
    const { nav, calls } = createAndroidNav();
    const haptics = createCubeHaptics({
      navigatorRef: nav,
      reducedMotion: true,
      now: clock.now,
      setTimeoutFn: clock.setTimeoutFn,
      clearTimeoutFn: clock.clearTimeoutFn,
    });

    haptics.handlePointerHover(true, 0);
    haptics.handlePointerHover(true, 1);
    haptics.handleBlockClick();
    haptics.syncExpandedState(true);
    clock.advance(200);
    assert.equal(calls.length, 0);

    // Re-enable motion, queue hover tick, then dispose before firing
    haptics.setReducedMotion(false);
    haptics.handlePointerHover(true, 2);
    clock.advance(100);
    haptics.handlePointerHover(true, 3);
    assert.equal(clock.pendingCount(), 1);

    haptics.dispose();
    assert.equal(clock.pendingCount(), 0);
    assert.equal(calls[calls.length - 1], 0); // cancel signal
    const countAfterDispose = calls.length;
    clock.advance(500);
    assert.equal(haptics.handleBlockClick(), false);
    assert.equal(calls.length, countAfterDispose);
  });
});
