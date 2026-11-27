"use client";

import { useEffect, type RefObject } from "react";

/** How long the layer that opened the chat gets to close and hand its focus back. */
const SETTLE_MS = 600;

/** What can hold a focus trap around the thing that was clicked: a menu, the command palette. */
const LAYER_SELECTOR = '[role="menu"], [role="dialog"], [role="listbox"]';

/**
 * Moves focus into `ref` while `active` — and keeps it there until whatever
 * opened it has finished closing. A flyout menu or the command palette traps
 * focus until it unmounts, then hands it to its trigger (or drops it on
 * `<body>`), which would leave the panel open with the keyboard somewhere else.
 *
 * `onSettle` gets the element focus came to rest on once that layer was gone —
 * the place to send it back to later. The watch ends at the person's first
 * click or key press: from then on, where focus goes is their call.
 */
export function useClaimFocus(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onSettle?: (restedOn: HTMLElement) => void,
) {
  useEffect(() => {
    const target = ref.current;
    if (!active || !target) return;

    const opener = document.activeElement;
    const openerLayer = opener instanceof Element ? opener.closest(LAYER_SELECTOR) : null;
    const deadline = performance.now() + SETTLE_MS;
    let frame = 0;

    const claim = () => {
      const current = document.activeElement;
      // Still inside the layer that is closing: its trap would only take focus back.
      const trapped = Boolean(openerLayer?.isConnected && openerLayer.contains(current));
      if (!trapped && !target.contains(current)) {
        if (current instanceof HTMLElement && current !== document.body) onSettle?.(current);
        target.focus({ preventScroll: true });
      }
      if (performance.now() < deadline) frame = requestAnimationFrame(claim);
    };
    claim();

    const stop = () => cancelAnimationFrame(frame);
    window.addEventListener("pointerdown", stop, true);
    window.addEventListener("keydown", stop, true);
    return () => {
      stop();
      window.removeEventListener("pointerdown", stop, true);
      window.removeEventListener("keydown", stop, true);
    };
    // `onSettle` is read when focus settles, not subscribed to.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ref]);
}
