// Mode key → geometry builder. Trimmed to the one mode the app uses
// (`solving` = rubik); upstream ships nine.

import type { ModeKey } from "../presets";
import type { ModeDraw, ModeFrame } from "./types";
import { paintFrame } from "./core";
import { frameRubik } from "./rubik";

/**
 * The portable surface: pure geometry, no canvas. The React Native port
 * imports exactly these functions, so its output is identical to the web's
 * by construction rather than by re-implementation.
 */
export const MODE_FRAMES: Record<ModeKey, ModeFrame> = {
  rubik: frameRubik,
};

/** Canvas painters, derived from the geometry. The 2D-canvas binding. */
export const MODE_DRAWS: Record<ModeKey, ModeDraw> = Object.fromEntries(
  Object.entries(MODE_FRAMES).map(([key, frame]) => [
    key,
    ((ctx, size, t, dark, opts) => paintFrame(ctx, frame(size, t, opts), dark)) as ModeDraw,
  ]),
) as Record<ModeKey, ModeDraw>;
