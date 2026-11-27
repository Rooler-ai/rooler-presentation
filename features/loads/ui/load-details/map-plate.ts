/**
 * The floating white plate every trip-map control shares (Figma 3545:63929).
 *
 * Its own module so overlays rendered by the load page — the fuel pill, the
 * re-plan proposals — share the look without importing `trip-map-section`,
 * which would pull Mapbox out of its lazy chunk.
 */
const MAP_PLATE_SHADOW = "shadow-[0px_0px_8px_0px_rgba(94,92,92,0.25)]";

export const MAP_PLATE = `rounded-[10px] bg-surface ${MAP_PLATE_SHADOW}`;
