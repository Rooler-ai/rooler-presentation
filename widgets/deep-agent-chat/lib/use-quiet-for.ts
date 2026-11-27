"use client";

import { useEffect, useState } from "react";

/**
 * `true` once `signal` has not changed for `ms` — e.g. a reply's length while the model
 * stops writing to think or call a tool, so the thread can say the agent is still at it.
 * Any change makes it `false` again at once.
 */
export function useQuietFor(signal: unknown, ms: number): boolean {
  const [settled, setSettled] = useState<{ value: unknown } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSettled({ value: signal }), ms);
    return () => clearTimeout(timer);
  }, [signal, ms]);

  return settled !== null && Object.is(settled.value, signal);
}
