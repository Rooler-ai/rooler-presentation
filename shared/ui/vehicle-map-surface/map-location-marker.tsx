/**
 * A plain map pin — a blue teardrop with a hole in it — for a point that is
 * just a place: where a PTI location step was answered, and anything else whose
 * marker carries no domain of its own. `MapShieldMarker` (safety) and
 * `MapRepairMarker` (work orders) say what happened there; this one only says
 * where.
 *
 * Filled rather than the stroked `IconMarkerPin01` (same two subpaths, taken
 * from it): over a map, an outline glyph shows tiles through its middle and
 * stops reading as a pin. Anchored `center` by the map surface, so it shifts
 * itself up by half its height — the tip is what points at the coordinate.
 *
 * Lives outside the map surface file so importing it never drags
 * `react-map-gl` into an eager chunk.
 */

/** Untitled UI `marker-pin-01`, its two subpaths: the teardrop, then its eye. */
const PIN_PATH =
  "M10.0007 18.3326C13.334 14.9994 16.6674 12.0146 16.6674 8.3327C16.6674 4.6508 13.6826 1.666 10.0007 1.666C6.3188 1.666 3.334 4.6508 3.334 8.3327C3.334 12.0146 6.6673 14.9994 10.0007 18.3326Z";
const PIN_EYE_PATH =
  "M10.0007 10.8327C11.3814 10.8327 12.5007 9.7134 12.5007 8.3327C12.5007 6.952 11.3814 5.8327 10.0007 5.8327C8.62 5.8327 7.5007 6.952 7.5007 8.3327C7.5007 9.7134 8.62 10.8327 10.0007 10.8327Z";

export function MapLocationMarker() {
  return (
    <span className="block -translate-y-1/2 text-accent-blue drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
      <svg viewBox="0 0 20 20" className="size-9" aria-hidden="true">
        <path d={PIN_PATH} fill="currentColor" />
        {/* White, not a cut-out: the hole has to stay white over any tile. */}
        <path d={PIN_EYE_PATH} fill="white" />
      </svg>
    </span>
  );
}
