import { useCallback, useRef } from "react";

/** Interactions that make an element the one the user is scrolling. */
const CLAIM_EVENTS = ["pointerenter", "wheel", "touchstart", "focusin", "keydown"] as const;

/**
 * Two scroll containers that move as one, on both axes — side-by-side tables whose rows
 * must stay level. Returns a callback ref for each; hand them to the two elements (for a
 * `DataGridTable`, its `scrollContainerRef`).
 *
 * Only the element the user is on drives the other. Without that, the follower's own
 * scroll event would echo back — and when it can't scroll as far (a narrower table
 * clamps `scrollLeft`), the echo would drag the leader back to the follower's limit.
 */
export function useSyncedScrollPair(): [
  (node: HTMLElement | null) => void,
  (node: HTMLElement | null) => void,
] {
  const nodes = useRef<[HTMLElement | null, HTMLElement | null]>([null, null]);
  const leader = useRef<HTMLElement | null>(null);
  const unbind = useRef<(() => void) | null>(null);

  const bind = useCallback(() => {
    unbind.current?.();
    unbind.current = null;
    const [a, b] = nodes.current;
    if (!a || !b) return;

    const offs = (
      [
        [a, b],
        [b, a],
      ] as const
    ).map(([source, target]) => {
      const claim = () => {
        leader.current = source;
      };
      const follow = () => {
        if (leader.current && leader.current !== source) return;
        // A scroll nobody claimed (restored position, keyboard in a child) leads too.
        leader.current = source;
        if (target.scrollTop !== source.scrollTop) target.scrollTop = source.scrollTop;
        if (target.scrollLeft !== source.scrollLeft) target.scrollLeft = source.scrollLeft;
      };
      for (const type of CLAIM_EVENTS) source.addEventListener(type, claim, { passive: true });
      source.addEventListener("scroll", follow, { passive: true });
      return () => {
        for (const type of CLAIM_EVENTS) source.removeEventListener(type, claim);
        source.removeEventListener("scroll", follow);
      };
    });
    unbind.current = () => offs.forEach((off) => off());
  }, []);

  const first = useCallback(
    (node: HTMLElement | null) => {
      nodes.current[0] = node;
      bind();
    },
    [bind],
  );
  const second = useCallback(
    (node: HTMLElement | null) => {
      nodes.current[1] = node;
      bind();
    },
    [bind],
  );

  return [first, second];
}
