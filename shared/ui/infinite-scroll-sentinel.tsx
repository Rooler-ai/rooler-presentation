"use client";

import { useEffect, useRef } from "react";

export interface InfiniteScrollSentinelProps {
  /** Asks for the next page. Called at most once per armed state. */
  onVisible: () => void;
  /** True while a page is in flight — intersections are ignored. */
  disabled: boolean;
  /** Re-arms the sentinel when it changes (i.e. when new rows actually land). */
  resetKey: number;
  /**
   * The element the list scrolls inside, when that is not the document.
   * Against the document viewport a sentinel inside a clipped panel never
   * reports an intersection — the panel's own overflow hides it from the
   * viewport's point of view — so a list with its own scrollbar has to name
   * its scroller here. Omit for a list the page itself scrolls.
   */
  root?: Element | null;
}

/**
 * Invisible marker at the foot of an infinite list; the next page is asked for
 * when it scrolls into view (300px early, so the join is seamless).
 *
 * Fires at most once per **armed** state, and is re-armed by two things only:
 * `resetKey` changing (new rows actually landed) or the sentinel leaving the
 * viewport (the user scrolled away and back — a manual retry). That pairing is
 * what makes pages chain while each fetch grows the data, yet lets a FAILING
 * page not loop: its count does not change, so the sentinel stays disarmed
 * until the user scrolls it out and back in.
 *
 * `disabled` (a page in flight) is read through a ref so the observer never has
 * to be rebuilt just because a request started or finished.
 */
export function InfiniteScrollSentinel({
  onVisible,
  disabled,
  resetKey,
  root,
}: InfiniteScrollSentinelProps) {
  const ref = useRef<HTMLDivElement>(null);
  const armedRef = useRef(true);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  useEffect(() => {
    armedRef.current = true;
  }, [resetKey]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            armedRef.current = true;
          } else if (armedRef.current && !disabledRef.current) {
            armedRef.current = false;
            onVisible();
          }
        }
      },
      { root: root ?? null, rootMargin: "300px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
    // `resetKey` recreates the observer so its initial callback re-checks the
    // (freshly re-armed) sentinel and chains the next page if still on screen.
  }, [onVisible, resetKey, root]);

  return <div ref={ref} aria-hidden="true" />;
}
