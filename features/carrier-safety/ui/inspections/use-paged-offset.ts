"use client";

import { useState } from "react";

/**
 * A list's `offset` that falls back to 0 whenever `resetKey` changes (a new
 * search, level, sort or page size) — derived during render, so no effect
 * and no stale page flashes in between.
 */
export function usePagedOffset(resetKey: string): [number, (offset: number) => void] {
  const [state, setState] = useState({ key: resetKey, offset: 0 });
  const offset = state.key === resetKey ? state.offset : 0;
  return [offset, (next: number) => setState({ key: resetKey, offset: next })];
}
