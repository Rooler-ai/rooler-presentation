"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { pickActiveSection } from "../lib/sop-read";

/** How far under the top of what scrolls a heading counts as reached (px). */
const READING_LINE = 120;
/** What the reader does to scroll on their own — it ends a jump's hold on the picked entry. */
const READER_SCROLL_EVENTS = ["wheel", "touchmove", "keydown", "pointerdown"] as const;

/** The nearest ancestor that scrolls; `null` = the window. */
function scrollParentOf(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) {
      return node;
    }
  }
  return null;
}

/**
 * "On this page" for the headings with these ids: which one the reader is
 * at (`activeId`) and `jumpTo(id)`, a smooth scroll to it. It follows
 * whatever scrolls the headings — the Read tab's own column from `xl`, the
 * whole body below it — through one capturing scroll listener, measured once
 * per frame. A picked entry stays current until the reader scrolls on their
 * own: a section near the end can't reach the reading line, and the jump's
 * smooth scroll would otherwise hand the highlight to the last one. Pass a
 * memoised `ids`.
 */
export function useActiveSection(ids: readonly string[]) {
  const [measured, setMeasured] = useState<string | null>(null);
  const picked = useRef(false);

  useEffect(() => {
    if (ids.length === 0) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (picked.current) return;
      const headings = ids.map((id) => document.getElementById(id));
      const first = headings.find((heading): heading is HTMLElement => heading !== null);
      if (!first) return;
      const scroller = scrollParentOf(first);
      const top = scroller ? scroller.getBoundingClientRect().top : 0;
      const atEnd = scroller
        ? scroller.scrollTop > 0 &&
          scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4
        : window.scrollY > 0 &&
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const tops = headings.map((heading) =>
        heading ? heading.getBoundingClientRect().top - top : Number.POSITIVE_INFINITY,
      );
      const index = pickActiveSection(tops, READING_LINE, atEnd);
      setMeasured(ids[index] ?? null);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const release = () => {
      picked.current = false;
    };
    schedule();
    document.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    for (const type of READER_SCROLL_EVENTS) {
      window.addEventListener(type, release, { capture: true, passive: true });
    }
    return () => {
      if (frame) cancelAnimationFrame(frame);
      document.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      for (const type of READER_SCROLL_EVENTS) {
        window.removeEventListener(type, release, { capture: true });
      }
    };
  }, [ids]);

  const jumpTo = useCallback((id: string) => {
    const heading = document.getElementById(id);
    if (!heading) return;
    picked.current = true;
    setMeasured(id);
    heading.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  // A language switch brings new ids: until measured again, the first is current.
  const activeId = measured && ids.includes(measured) ? measured : (ids[0] ?? null);
  return { activeId, jumpTo };
}
