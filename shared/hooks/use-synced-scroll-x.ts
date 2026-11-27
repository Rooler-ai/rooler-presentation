import { useCallback, useRef } from "react";

const STRIP_ATTR = "data-sync-scroll-x";
/** One object for every caller: a host that memoizes on it must not rebuild per render. */
const STRIP_PROPS: Record<string, string> = { [STRIP_ATTR]: "" };

/** Interactions that make a strip the one the user is scrolling. */
const CLAIM_EVENTS = ["pointerover", "wheel", "touchstart", "focusin", "keydown"] as const;

/**
 * One horizontal scroll shared by every `[data-sync-scroll-x]` strip inside a
 * container — the calendar week view's day columns, which scroll between
 * pinned Drivers and Totals columns in the header and in every dispatcher
 * card, and the Live Board's week column, in its header and every row; they
 * must stay column-aligned. `containerRef` goes on the board, `stripRef` (plus
 * `stripProps`) on each strip; a strip that mounts later — a group expanded,
 * the next page loaded, a virtualized row scrolled in — starts at the shared
 * offset, which begins at `initialOffset`.
 *
 * Only the strip the user is on drives the rest: a follower's own scroll event
 * lands a frame late, and letting it lead would drag a momentum scroll back
 * (same reasoning as `useSyncedScrollPair`).
 */
export function useSyncedScrollX(initialOffset = 0) {
  const offset = useRef(initialOffset);
  const leader = useRef<Element | null>(null);
  const unbind = useRef<(() => void) | null>(null);

  const containerRef = useCallback((node: HTMLElement | null) => {
    unbind.current?.();
    unbind.current = null;
    if (!node) return;

    const claim = (event: Event) => {
      leader.current =
        event.target instanceof Element ? event.target.closest(`[${STRIP_ATTR}]`) : null;
    };
    const follow = (event: Event) => {
      const source = event.target;
      if (!(source instanceof HTMLElement) || !source.hasAttribute(STRIP_ATTR)) return;
      if (leader.current && leader.current !== source) return;
      offset.current = source.scrollLeft;
      node.querySelectorAll<HTMLElement>(`[${STRIP_ATTR}]`).forEach((strip) => {
        if (strip !== source && strip.scrollLeft !== offset.current) {
          strip.scrollLeft = offset.current;
        }
      });
    };

    // `scroll` does not bubble — a capturing listener on the board still sees every strip's.
    for (const type of CLAIM_EVENTS) {
      node.addEventListener(type, claim, { capture: true, passive: true });
    }
    node.addEventListener("scroll", follow, { capture: true, passive: true });
    unbind.current = () => {
      for (const type of CLAIM_EVENTS) node.removeEventListener(type, claim, { capture: true });
      node.removeEventListener("scroll", follow, { capture: true });
    };
  }, []);

  const stripRef = useCallback((node: HTMLElement | null) => {
    if (node) node.scrollLeft = offset.current;
  }, []);

  return { containerRef, stripRef, stripProps: STRIP_PROPS };
}
