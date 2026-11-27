"use client";

import { useCallback, useRef } from "react";

const DEFAULT_EXCLUDE = "input, textarea, select, [role='combobox'], [data-no-drag-scroll]";

/**
 * Horizontal drag-to-scroll for overflow containers. Returns a callback ref.
 * Clicks survive (drag only kicks in past a small threshold, and the click
 * right after a drag is swallowed); interactive children and elements marked
 * `data-no-drag-scroll` (e.g. a dnd handle) never start a scroll-drag.
 */
export function useDragScroll<T extends HTMLElement>(): (node: T | null) => void {
  const cleanupRef = useRef<(() => void) | null>(null);

  return useCallback((node: T | null) => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (!node) return;

    let pointerId: number | null = null;
    let startX = 0;
    let startScrollLeft = 0;
    let dragging = false;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || pointerId !== null) return;
      if ((e.target as HTMLElement).closest(DEFAULT_EXCLUDE)) return;
      pointerId = e.pointerId;
      startX = e.clientX;
      startScrollLeft = node.scrollLeft;
      dragging = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      if (!dragging && Math.abs(dx) < 5) return;
      dragging = true;
      node.scrollLeft = startScrollLeft - dx;
    };

    const onPointerEnd = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      /* `dragging` stays true until the trailing click is swallowed. */
    };

    const onClickCapture = (e: MouseEvent) => {
      if (!dragging) return;
      dragging = false;
      e.preventDefault();
      e.stopPropagation();
    };

    node.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    node.addEventListener("click", onClickCapture, true);

    cleanupRef.current = () => {
      node.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      node.removeEventListener("click", onClickCapture, true);
    };
  }, []);
}
