"use client";

import { useEffect, useRef, useState } from "react";

/** How long a value shown since `shownAt` must still stay before the next may replace it. */
export function msUntilSwitch(shownAt: number, now: number, minMs: number): number {
  return Math.max(0, minMs - (now - shownAt));
}

/**
 * `value`, but each shown value stays on screen for at least `minMs` — a change that
 * arrives sooner waits, and only the latest one then shows. For a status line fed by a
 * fast stream: a tool that finishes in 200ms would otherwise flash its phrase and drop
 * straight back to "Thinking…".
 */
export function useSteadyValue<T>(value: T, minMs: number): T {
  const [shown, setShown] = useState(value);
  const shownAt = useRef(Date.now());

  useEffect(() => {
    if (Object.is(value, shown)) return;
    const wait = msUntilSwitch(shownAt.current, Date.now(), minMs);
    const show = () => {
      shownAt.current = Date.now();
      setShown(value);
    };
    if (wait <= 0) {
      show();
      return;
    }
    const timer = setTimeout(show, wait);
    return () => clearTimeout(timer);
  }, [value, shown, minMs]);

  return shown;
}
