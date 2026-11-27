"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Puts a scrolling list back where it stood — `scrollTop`, from the screen the
 * person came back to. `ready` is "the rows are there": a screen's first render
 * has no list yet (the support session id is read after it), and an empty box
 * has nowhere to scroll to.
 */
export function useScrollRestore<T extends HTMLElement>(scrollTop: number, ready: boolean) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    if (ready && ref.current) ref.current.scrollTop = scrollTop;
  }, [ready, scrollTop]);
  return ref;
}
