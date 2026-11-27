"use client";

import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapboxMap } from "mapbox-gl";

import {
  easeInOutCubic,
  lerpLngLat,
  sameLook,
  sameMembers,
  type LngLat,
  type PinState,
} from "../lib";

/** How long a pin takes to slide to a new position. */
const SLIDE_MS = 1000;
/**
 * More pins sliding at once than this, and the rest jump instead. A
 * telematics sync can move the whole fleet in one message; past a few hundred
 * the per-frame update would cost more than the motion is worth.
 */
const MAX_SLIDING = 400;
/** A pin this far past the edge still counts as on screen — part of it shows. */
const ON_SCREEN_MARGIN_PX = 40;

export interface FleetPinTarget extends PinState {
  uuid: string;
}

interface Slide {
  from: LngLat;
  to: LngLat;
  startedAt: number;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Keeps the pins' GeoJSON source (`dynamic: true`) in step with the trucks,
 * imperatively — the source is never handed React's data, so a render never
 * snaps a sliding pin.
 *
 * - A different set of trucks (a filter, opening or closing one) is drawn
 *   at once with `setData`.
 * - The same set with new positions slides the pins that moved, over
 *   {@link SLIDE_MS}, sending Mapbox only the moving pins each frame
 *   (`updateData`). A pin already sliding sets off again from where it is.
 * - A pin that is off screen at both ends, a hidden tab, and
 *   `prefers-reduced-motion` all jump straight to the new spot.
 * - A change of image only (status, engine) is applied at once.
 *
 * The source can be swapped for a new, empty one under us: react-map-gl
 * re-creates it after StrictMode's double mount in dev, and after a style
 * reload. The hook watches for a different source object and refills it.
 */
export function useFleetPins(
  map: MapboxMap | null,
  sourceId: string,
  targets: FleetPinTarget[],
): void {
  /* Mapbox keys a dynamic source's features by numeric id; each truck keeps one. */
  const idsRef = useRef(new Map<string, number>());
  /** What is drawn right now, mid-slide included. */
  const shownRef = useRef(new Map<string, PinState>());
  const slidesRef = useRef(new Map<string, Slide>());
  const frameRef = useRef<number | null>(null);
  /** The source the pins were last written to. */
  const sourceRef = useRef<GeoJSONSource | null>(null);
  const [sourceGeneration, setSourceGeneration] = useState(0);

  useEffect(() => {
    if (!map) return;
    // Cheap on every event: an identity check, and a render only on a new source.
    const watch = () => {
      const current = map.getSource(sourceId);
      if (current && current !== sourceRef.current) setSourceGeneration((n) => n + 1);
    };
    map.on("sourcedata", watch);
    map.on("styledata", watch);
    watch();
    return () => {
      map.off("sourcedata", watch);
      map.off("styledata", watch);
    };
  }, [map, sourceId]);

  useEffect(
    () => () => {
      if (frameRef.current != null) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  useEffect(() => {
    const source = map?.getSource(sourceId) as GeoJSONSource | undefined;
    if (!map || !source) return;

    const ids = idsRef.current;
    const slides = slidesRef.current;
    if (source !== sourceRef.current) {
      // A new, empty source: forget what was drawn so it is filled in full.
      sourceRef.current = source;
      shownRef.current = new Map();
      slides.clear();
      if (frameRef.current != null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    const featureOf = (uuid: string, pin: PinState): GeoJSON.Feature<GeoJSON.Point> => {
      let id = ids.get(uuid);
      if (id == null) {
        id = ids.size + 1;
        ids.set(uuid, id);
      }
      return {
        type: "Feature",
        id,
        geometry: { type: "Point", coordinates: [pin.lng, pin.lat] },
        properties: { uuid, status: pin.status, engine: pin.engine },
      };
    };
    const collection = (features: GeoJSON.Feature<GeoJSON.Point>[]) => ({
      type: "FeatureCollection" as const,
      features,
    });

    const next = new Map(targets.map((target) => [target.uuid, target]));
    const shown = shownRef.current;

    if (shown.size === 0 || !sameMembers(shown, next)) {
      slides.clear();
      if (frameRef.current != null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      shownRef.current = new Map(targets.map(({ uuid, ...pin }) => [uuid, pin] as const));
      source.setData(collection(targets.map(({ uuid, ...pin }) => featureOf(uuid, pin))));
      return;
    }

    const canSlide = !prefersReducedMotion() && !document.hidden;
    // In pixels, not `getBounds()`: that leaves out the camera padding, so a
    // pin in the padded strip by the edge — plainly visible — would count as
    // off screen and jump.
    const { clientWidth: width, clientHeight: height } = map.getContainer();
    const onScreenAt = (point: LngLat) => {
      const { x, y } = map.project(point);
      return (
        x >= -ON_SCREEN_MARGIN_PX &&
        y >= -ON_SCREEN_MARGIN_PX &&
        x <= width + ON_SCREEN_MARGIN_PX &&
        y <= height + ON_SCREEN_MARGIN_PX
      );
    };
    const now = performance.now();
    const settled: GeoJSON.Feature<GeoJSON.Point>[] = [];

    for (const target of targets) {
      const pin = shown.get(target.uuid)!;
      const slide = slides.get(target.uuid);
      const bound: LngLat = slide ? slide.to : [pin.lng, pin.lat];
      const lookChanged = !sameLook(pin, target);
      pin.status = target.status;
      pin.engine = target.engine;

      if (bound[0] === target.lng && bound[1] === target.lat) {
        // Not moving anew. A sliding pin picks its new look up next frame.
        if (lookChanged && !slide) settled.push(featureOf(target.uuid, pin));
        continue;
      }

      const from: LngLat = [pin.lng, pin.lat];
      const to: LngLat = [target.lng, target.lat];
      const onScreen = onScreenAt(from) || onScreenAt(to);
      if (canSlide && onScreen && (slide || slides.size < MAX_SLIDING)) {
        slides.set(target.uuid, { from, to, startedAt: now });
      } else {
        slides.delete(target.uuid);
        pin.lng = target.lng;
        pin.lat = target.lat;
        settled.push(featureOf(target.uuid, pin));
      }
    }

    if (settled.length) source.updateData(collection(settled));

    const step = (time: number) => {
      const frame: GeoJSON.Feature<GeoJSON.Point>[] = [];
      for (const [uuid, slide] of slides) {
        const pin = shownRef.current.get(uuid);
        if (!pin) {
          slides.delete(uuid);
          continue;
        }
        const progress = Math.min(1, (time - slide.startedAt) / SLIDE_MS);
        [pin.lng, pin.lat] = lerpLngLat(slide.from, slide.to, easeInOutCubic(progress));
        frame.push(featureOf(uuid, pin));
        if (progress === 1) slides.delete(uuid);
      }
      if (frame.length) source.updateData(collection(frame));
      frameRef.current = slides.size ? requestAnimationFrame(step) : null;
    };
    if (slides.size && frameRef.current == null) frameRef.current = requestAnimationFrame(step);
  }, [map, sourceId, targets, sourceGeneration]);
}
