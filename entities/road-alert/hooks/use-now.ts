"use client";

import { useEffect, useState } from "react";

/**
 * The current time, refreshed every `intervalMs` — for views whose content
 * depends on the clock (a hazard stops counting as "ahead" once it has gone
 * quiet), so render stays a pure function of state.
 */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
