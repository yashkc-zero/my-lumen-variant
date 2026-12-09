import { useEffect, useRef, useState } from 'react';

/**
 * Smooth ease-out numeric roll-up animation matching the Lumen Wallet walkthrough video.
 * Animates from ~92% of target (or previous value) to target on mount or triggerKey changes.
 */
export function useCountUp(
  target: number,
  options: { durationMs?: number; triggerKey?: string | number } = {}
): number {
  const { durationMs = 420, triggerKey = 0 } = options;
  const [displayValue, setDisplayValue] = useState(target);
  const prevTargetRef = useRef(target);
  const prevKeyRef = useRef(triggerKey);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || durationMs <= 0) {
      setDisplayValue(target);
      prevTargetRef.current = target;
      prevKeyRef.current = triggerKey;
      hasMountedRef.current = true;
      return;
    }

    const isInitialMount = !hasMountedRef.current;
    hasMountedRef.current = true;
    const keyChanged = prevKeyRef.current !== triggerKey;
    const from = isInitialMount || keyChanged ? target * 0.9 : prevTargetRef.current;
    prevTargetRef.current = target;
    prevKeyRef.current = triggerKey;

    if (Math.abs(target - from) < 0.001) {
      setDisplayValue(target);
      return;
    }

    let frameId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayValue(from + (target - from) * eased);
      if (t < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplayValue(target);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [target, durationMs, triggerKey]);

  return displayValue;
}
