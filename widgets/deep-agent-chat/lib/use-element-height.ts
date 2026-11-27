"use client";

import { useLayoutEffect, useState } from "react";

/**
 * The element's border-box height in px, kept current while it changes; 0 when there is
 * no element. Pass the element from a callback ref (`useState` setter), not `ref.current`.
 */
export function useElementHeight(element: HTMLElement | null): number {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setHeight(Math.round(entry?.borderBoxSize[0]?.blockSize ?? element.offsetHeight));
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      setHeight(0);
    };
  }, [element]);
  return height;
}
