"use client";

import { useEffect, useRef } from "react";

/**
 * Fires `onRead` once the `endRef` sentinel — placed after a document's last
 * paragraph — scrolls into view. A sentinel clipped by the collapsed text box
 * does not count, so a long document is only "read" after "show more" and a
 * scroll to its end. `timeOnDocumentMs` runs from the card's first appearance.
 */
export function useReadToEnd(onRead: (timeOnDocumentMs: number) => void, done: boolean) {
  const cardRef = useRef<HTMLElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const onReadRef = useRef(onRead);

  useEffect(() => {
    onReadRef.current = onRead;
  });

  useEffect(() => {
    const card = cardRef.current;
    const end = endRef.current;
    if (done || !card || !end) return;

    let seenAt: number | null = null;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        seenAt ??= performance.now();
        if (entry.target === end) {
          observer.disconnect();
          onReadRef.current(Math.round(performance.now() - seenAt));
          return;
        }
      }
    });
    observer.observe(card);
    observer.observe(end);
    return () => observer.disconnect();
  }, [done]);

  return { cardRef, endRef };
}
