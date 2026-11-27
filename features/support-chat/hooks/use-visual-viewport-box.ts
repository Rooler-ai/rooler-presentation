"use client";

import { useEffect, useState, type CSSProperties } from "react";

/** Less of the window than this out of view is a toolbar sliding, not a keyboard. */
const KEYBOARD_MIN_PX = 120;

/**
 * The box a full-screen sheet should keep to while the on-screen keyboard is
 * up. A phone's keyboard does not shrink the page — only the *visual* viewport,
 * the part actually in view — so a sheet pinned to the page's edges (`inset-0`)
 * keeps its bottom, composer included, under the keys.
 *
 * While `active`, this follows the visual viewport and answers with the visible
 * box; `undefined` when nothing covers the page (no keyboard, or a browser that
 * resizes the page itself), which leaves the stylesheet's `inset-0` in charge.
 */
export function useVisualViewportBox(active: boolean): CSSProperties | undefined {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;
    const read = () => {
      const covered = window.innerHeight - viewport.height;
      // A pinch-zoom shrinks it too; that is not a keyboard, and the sheet must not chase it.
      const keyboardUp = Math.abs(viewport.scale - 1) < 0.01 && covered > KEYBOARD_MIN_PX;
      const next = keyboardUp ? { top: viewport.offsetTop, height: viewport.height } : null;
      setBox((current) =>
        current?.top === next?.top && current?.height === next?.height ? current : next,
      );
    };
    read();
    viewport.addEventListener("resize", read);
    viewport.addEventListener("scroll", read);
    return () => {
      viewport.removeEventListener("resize", read);
      viewport.removeEventListener("scroll", read);
    };
  }, [active]);

  return active && box ? { top: box.top, bottom: "auto", height: box.height } : undefined;
}
