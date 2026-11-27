"use client";

import { useLayoutEffect, useState } from "react";

/**
 * The element's inner (client) width in px, kept current while it changes; 0
 * when there is no element. Pass the element from a callback ref (a `useState`
 * setter), not `ref.current`, so the observer rebinds when the node changes.
 */
export function useElementWidth(element: HTMLElement | null): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    setWidth(element.clientWidth);
    return () => {
      observer.disconnect();
      setWidth(0);
    };
  }, [element]);
  return width;
}
