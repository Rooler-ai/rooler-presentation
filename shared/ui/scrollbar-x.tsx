"use client";

import * as React from "react";

import { cn } from "@/shared/lib/cn";

import { wheelDeltas } from "./data-grid-table/horizontal-wheel";

interface ScrollbarXProps {
  /** The element this bar scrolls sideways (e.g. a `DataGridTable` body, via `scrollContainerRef`). */
  target: HTMLElement | null;
  /**
   * Add a `group-hover/<name>:opacity-100` here to show the bar while the
   * pointer is anywhere over its board — on its own it shows only while
   * hovered, scrolled or dragged.
   */
  className?: string;
  style?: React.CSSProperties;
}

/** The thumb never shrinks below a grabbable size, however long the content. */
const MIN_THUMB_PX = 32;
/** How long the bar stays up after a scroll it didn't drive. */
const SHOW_AFTER_SCROLL_MS = 900;

/**
 * A horizontal scrollbar drawn for another element — for a scroller whose own
 * bar is hidden or would sit in the wrong place: a grid with a pane pinned to
 * its right gets this bar under its scrolling columns only, and the pane its
 * own (`DataGridTable externalHorizontalScrollbar`).
 *
 * Drawn, not native, so it looks and works the same everywhere (macOS hides
 * native bars until a scroll; a mouse can't reach what it can't see): drag
 * the thumb, click the track to jump there, or turn the wheel over the bar —
 * any wheel scrolls it sideways. Hidden until hovered, scrolled or dragged;
 * renders an empty strip while the target doesn't overflow.
 */
export function ScrollbarX({ target, className, style }: ScrollbarXProps) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [trackWidth, setTrackWidth] = React.useState(0);
  const [metrics, setMetrics] = React.useState({ left: 0, scroll: 0, client: 0 });
  const [dragging, setDragging] = React.useState(false);
  const [recentlyScrolled, setRecentlyScrolled] = React.useState(false);

  // The target's sideways position and extent, kept current.
  React.useEffect(() => {
    if (!target) return;
    let lastLeft = target.scrollLeft;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const read = () =>
      setMetrics({
        left: target.scrollLeft,
        scroll: target.scrollWidth,
        client: target.clientWidth,
      });
    const onScroll = () => {
      read();
      // A vertical scroll fires here too — only a sideways one shows the bar.
      if (target.scrollLeft === lastLeft) return;
      lastLeft = target.scrollLeft;
      setRecentlyScrolled(true);
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setRecentlyScrolled(false), SHOW_AFTER_SCROLL_MS);
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(target);
    for (const child of Array.from(target.children)) observer.observe(child);
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      target.removeEventListener("scroll", onScroll);
      clearTimeout(hideTimer);
    };
  }, [target]);

  React.useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setTrackWidth(entry.contentRect.width);
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  const range = Math.max(0, metrics.scroll - metrics.client);
  const thumbWidth =
    range > 0 && metrics.scroll > 0
      ? Math.min(trackWidth, Math.max(MIN_THUMB_PX, (trackWidth * metrics.client) / metrics.scroll))
      : 0;
  const travel = Math.max(0, trackWidth - thumbWidth);
  const thumbLeft = range > 0 ? (metrics.left / range) * travel : 0;

  // Any wheel over the bar scrolls the target sideways — a mouse has no other.
  React.useEffect(() => {
    const track = trackRef.current;
    if (!track || !target) return;
    const onWheel = (event: WheelEvent) => {
      const { x, y } = wheelDeltas(event, target.clientWidth);
      const delta = x !== 0 ? x : y;
      if (delta === 0) return;
      event.preventDefault();
      target.scrollLeft += delta;
    };
    track.addEventListener("wheel", onWheel, { passive: false });
    return () => track.removeEventListener("wheel", onWheel);
  }, [target]);

  const handleThumbPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!target || travel === 0) return;
    event.preventDefault();
    event.stopPropagation();
    const thumb = event.currentTarget;
    const startX = event.clientX;
    const startLeft = target.scrollLeft;
    const perPixel = range / travel;
    thumb.setPointerCapture(event.pointerId);
    setDragging(true);
    const move = (moveEvent: PointerEvent) => {
      target.scrollLeft = startLeft + (moveEvent.clientX - startX) * perPixel;
    };
    const end = () => {
      thumb.removeEventListener("pointermove", move);
      thumb.removeEventListener("pointerup", end);
      thumb.removeEventListener("pointercancel", end);
      setDragging(false);
    };
    thumb.addEventListener("pointermove", move);
    thumb.addEventListener("pointerup", end);
    thumb.addEventListener("pointercancel", end);
  };

  // A click on the track brings the thumb's middle to the click.
  const handleTrackPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!target || !track || travel === 0) return;
    const x = event.clientX - track.getBoundingClientRect().left - thumbWidth / 2;
    target.scrollLeft = (Math.min(travel, Math.max(0, x)) / travel) * range;
  };

  return (
    <div
      ref={trackRef}
      aria-hidden
      data-active={dragging || recentlyScrolled || undefined}
      onPointerDown={handleTrackPointerDown}
      className={cn(
        "group/scrollbar relative h-3 opacity-0 transition-opacity duration-150 select-none hover:opacity-100 data-active:opacity-100",
        range === 0 && "pointer-events-none",
        className,
      )}
      style={style}
    >
      {range > 0 ? (
        <div
          onPointerDown={handleThumbPointerDown}
          data-dragging={dragging || undefined}
          className="absolute inset-y-[3px] left-0 cursor-grab rounded-full bg-(--scrollbar-thumb) transition-[top,bottom,background-color] group-hover/scrollbar:inset-y-0.5 group-hover/scrollbar:bg-(--scrollbar-thumb-hover) data-dragging:inset-y-0.5 data-dragging:cursor-grabbing data-dragging:bg-(--scrollbar-thumb-hover)"
          style={{ width: thumbWidth, transform: `translateX(${thumbLeft}px)` }}
        />
      ) : null}
    </div>
  );
}
