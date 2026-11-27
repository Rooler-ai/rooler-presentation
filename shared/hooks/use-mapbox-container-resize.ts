"use client";

import { useEffect, useRef, type RefObject } from "react";

/** The slice of react-map-gl's MapRef this hook needs. */
interface ResizableMap {
  resize: () => unknown;
  getMap: () => { triggerRepaint: () => void };
}

/**
 * Keeps a Mapbox map sized to its container.
 *
 * Mapbox GL's built-in `trackResize` only listens to `window` resize —
 * layout-driven container changes (sidebar collapse, split panes, drawers)
 * go unnoticed and the canvas stays clipped at its old size. Watching the
 * container with a ResizeObserver and calling `map.resize()` is the
 * integration Mapbox expects the app to provide.
 *
 * The frame choreography below exists because `resize()` clears the WebGL
 * buffer immediately while Mapbox repaints only on the next animation frame —
 * resizing naively paints a blank canvas for a frame, which strobes gray
 * through a width transition. Each tick schedules the next one BEFORE calling
 * `resize()`, so the repaint queued by the previous tick lands in the same
 * frame as the buffer clear and every frame paints fully rendered at the
 * current width. The loop stops itself one quiet frame after the container
 * stops changing, with a final resize for a crisp end state.
 *
 * Pair the container with the `mapbox-fluid-canvas` class (globals.css) —
 * it stretches the last rendered frame across the single frame between the
 * first size change and the loop's first tick.
 */
export function useMapboxContainerResize(
  mapRef: RefObject<ResizableMap | null>,
  containerRef: RefObject<HTMLElement | null>,
  /** Pass false while a fallback (no map) is rendered; re-attaches on flip. */
  enabled = true,
  /**
   * Run once the container has stopped changing and the final `resize()` has
   * landed. The canvas is stretched to the wrapper by CSS while a size change
   * is in flight (see the class note above), so anything measured in map units
   * — a fitted camera above all — is only trustworthy from here. Kept in a ref
   * internally, so an inline arrow doesn't re-attach the observer.
   */
  onSettled?: () => void,
) {
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;

  useEffect(() => {
    if (!enabled) return;
    const node = containerRef.current;
    if (!node) return;

    let frame = 0;
    let running = false;
    let dirty = false;

    const tick = () => {
      if (!dirty) {
        // No size change since the last tick — the transition has settled.
        running = false;
        mapRef.current?.resize();
        settledRef.current?.();
        return;
      }
      dirty = false;
      frame = requestAnimationFrame(tick);
      mapRef.current?.resize();
    };

    const observer = new ResizeObserver(() => {
      dirty = true;
      if (running) return;
      const map = mapRef.current?.getMap();
      if (!map) return;
      running = true;
      // Prime a repaint so the first tick's buffer clear is redrawn in-frame.
      map.triggerRepaint();
      frame = requestAnimationFrame(tick);
    });
    observer.observe(node);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [enabled, mapRef, containerRef]);
}
