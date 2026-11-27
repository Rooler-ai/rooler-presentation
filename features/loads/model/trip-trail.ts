import type { OffRouteSegment, TrailDeadhead, TrailPoint } from "@/shared/api/generated/models";
import { haversineMetres, metresToMiles, type LatLon } from "@/shared/lib/geo";

/**
 * Where the truck actually drove, against where it was dispatched
 * (`GET /trips/{uuid}/positions`, see `docs/guides/load-map-layers.md`).
 *
 * Everything here is pure: the map component turns `buildTrailLines` into
 * GeoJSON and the panel renders `describeExcursion`, but the arithmetic —
 * distances, the detour surcharge in miles, the time it cost — lives here so
 * it can be tested without a Mapbox canvas.
 */

export type { OffRouteSegment, TrailDeadhead, TrailPoint };

/**
 * The backend's confirmed answer per fix. `unknown` stands in for a `null`
 * `deviation_state`, which means **not computed** (fix predates the feature,
 * or it never matched a route) — never "zero" and never "on route", so it gets
 * its own neutral rendering rather than being folded into `on_route`.
 */
export type TrailState =
  "on_route" | "drifting" | "off_route" | "rerouted" | "deadhead" | "unknown";

const KNOWN_STATES: readonly string[] = ["on_route", "drifting", "off_route", "rerouted"];

/**
 * What one fix should be drawn as.
 *
 * `leg` is checked **first and wins outright** — the backend's deadhead
 * contract (`docs/guides/load-map-layers.md`): on the empty leg the truck has not joined the dispatched line yet, so its
 * `lateral_m` and `deviation_state` are matched against a route it is not on
 * and are meaningless by construction. Painting a deadhead fix red would
 * report a wrong turn on a drive that had no route to turn off.
 */
export function trailState(point: Pick<TrailPoint, "deviation_state" | "leg">): TrailState {
  if (point.leg === "deadhead") return "deadhead";
  const raw = point.deviation_state;
  return raw && KNOWN_STATES.includes(raw) ? (raw as TrailState) : "unknown";
}

/**
 * Trail colours — the design-refresh map draws exactly three kinds of line
 * (Figma 3545:63895, re-confirmed against 689:9856): the dispatched route
 * solid blue, the actual trail dashed blue, and confirmed off-route stretches
 * solid red. `drifting` (the hysteresis band) and `rerouted` are part of the
 * trail, not deviations of their own; `unknown` keeps its neutral grey so a
 * pre-tracking trail never masquerades as a matched one. Mapbox paint
 * properties take literal colours, not CSS classes — `#1f7bd1` is `--primary`.
 *
 * The backend's off-route contract asks for **warn** styling on `drifting`, and the
 * design deliberately does not give it one: the legend defines three rows and
 * no fourth, so a 250 m wobble the state machine has not confirmed would be
 * shouting at the dispatcher before the backend is willing to. The number is
 * still there — `lateral_m` on hover. `deviation_suppressed` (the fuel-stop
 * whitelist) is the same call and is a deliberate no-op: it is the backend
 * saying *nothing happened*, so nothing is drawn.
 */
export const TRAIL_COLORS: Record<TrailState, string> = {
  on_route: "#1f7bd1",
  drifting: "#1f7bd1",
  off_route: "#e34848", // accent-red — confirmed
  rerouted: "#1f7bd1",
  /* --label-tertiary, and SOLID on the map (Figma 3645:66209). The empty leg
     is a real drive, just not this load's — grey says "not the freight" where
     the blue trail says "this is it". The backend's deadhead note suggests dashed
     instead; the design won, and dashed grey would in any case be a hair away
     from the dashed grey `unknown` already uses. */
  deadhead: "#7f9ea0",
  unknown: "#98a2b3", // grey — not computed
};

/** States that count as leaving the line, and so paint solid red on top. */
export const DEVIATION_STATES: readonly TrailState[] = ["off_route"];

/** The empty leg — its own line kind, never a deviation and never dashed blue. */
export const DEADHEAD_STATE: TrailState = "deadhead";

export interface TrailLine {
  state: TrailState;
  color: string;
  /** `[lng, lat]` pairs, Mapbox order. */
  coordinates: [number, number][];
  /** Miles actually driven along this run (seam leg included). */
  miles: number;
  /** Wall-clock seconds the run took; null when a timestamp failed to parse. */
  durationS: number | null;
  /** When the truck entered / left this run — the hover tooltip's window. */
  startedAt: string | null;
  endedAt: string | null;
  /**
   * Some of this run came from the truck's ELD (`source: telematics`). Those
   * pings are ~10 minutes — often miles — apart, so the line between them is
   * a straight-line guess at the road and its mileage undercounts. Runs are
   * NOT cut on source: the line kind is the state, this only qualifies it.
   */
  telematics: boolean;
}

/**
 * Split the trail into runs of one state each, so a single GeoJSON source can
 * be painted per-state. Consecutive runs overlap by one point on purpose —
 * without the shared vertex the line would show a gap at every transition,
 * which is exactly where the eye is going to be. Each run carries its own
 * miles/duration/window so the map's hover tooltip needs no second pass over
 * the fixes.
 */
export function buildTrailLines(points: TrailPoint[]): TrailLine[] {
  type Run = Omit<TrailLine, "miles" | "durationS">;
  const runs: Run[] = [];
  /* The seam vertex belongs to the previous run — its timestamp is when the
     truck was there, i.e. when the next run started. */
  let seamRecordedAt: string | null = null;

  for (const point of points) {
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon)) continue;
    const state = trailState(point);
    const coord: [number, number] = [point.lon, point.lat];
    const current = runs[runs.length - 1];
    const telematics = point.source === "telematics";
    if (current && current.state === state) {
      current.coordinates.push(coord);
      current.telematics ||= telematics;
      current.endedAt = point.recorded_at;
      seamRecordedAt = point.recorded_at;
      continue;
    }
    // Carry the previous run's last vertex into this one so the two meet.
    const seam = current ? current.coordinates[current.coordinates.length - 1] : undefined;
    runs.push({
      state,
      color: TRAIL_COLORS[state],
      coordinates: seam ? [seam, coord] : [coord],
      startedAt: seam ? seamRecordedAt : point.recorded_at,
      endedAt: point.recorded_at,
      telematics,
    });
    seamRecordedAt = point.recorded_at;
  }

  return runs
    .filter((run) => run.coordinates.length > 1)
    .map((run) => {
      const from = run.startedAt ? new Date(run.startedAt).getTime() : Number.NaN;
      const to = run.endedAt ? new Date(run.endedAt).getTime() : Number.NaN;
      return {
        ...run,
        miles: metresToMiles(pathMetres(run.coordinates.map(fromCoord))),
        durationS: Number.isNaN(from) || Number.isNaN(to) ? null : Math.max(0, (to - from) / 1000),
      };
    });
}

/* ------------------------------------------------------------------ *
 * Distance
 * ------------------------------------------------------------------ */

const MPH_PER_KPH = 0.621371;

/* The haversine itself is shared (`@/shared/lib/geo`) — the fleet repair-shop
   list needs the same maths in miles. Re-exported here because this module is
   where the trail's callers already look for it. */
export { haversineMetres, metresToMiles };

function pathMetres(path: LatLon[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i += 1) total += haversineMetres(path[i - 1]!, path[i]!);
  return total;
}

/** `[lng, lat]` (Mapbox/GeoJSON order) → the `{lat, lon}` the fixes use. */
function fromCoord(coord: [number, number]): LatLon {
  return { lat: coord[1]!, lon: coord[0]! };
}

function nearestVertexIndex(line: [number, number][], target: LatLon): number {
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < line.length; i += 1) {
    const distance = haversineMetres(fromCoord(line[i]!), target);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  return best;
}

/**
 * How long the dispatched line is between the two points an excursion left and
 * rejoined at — i.e. the miles the truck *should* have driven for that stretch.
 *
 * Snapping to the nearest vertex is deliberate: the planned line is a dense
 * polyline from the routing provider, so a vertex is within metres of the true
 * projection, and metres do not move a mileage figure rendered to one decimal.
 *
 * Null when there is no line to measure against. Note the caveat from
 * `docs/guides/load-map-layers.md`: `/trips/{uuid}/route` returns the **currently
 * active** version, so on a trip that rerouted mid-haul the earlier excursions
 * are being measured against a line that was not live at the time.
 */
export function plannedMilesBetween(
  line: [number, number][] | null | undefined,
  from: LatLon,
  to: LatLon,
): number | null {
  if (!line || line.length < 2) return null;
  const start = nearestVertexIndex(line, from);
  const end = nearestVertexIndex(line, to);
  const [lo, hi] = start <= end ? [start, end] : [end, start];
  return metresToMiles(pathMetres(line.slice(lo, hi + 1).map(fromCoord)));
}

/* ------------------------------------------------------------------ *
 * What a detour cost
 * ------------------------------------------------------------------ */

/** Fixes recorded inside `[started_at, ended_at]`, inclusive of both ends. */
export function pointsInWindow(
  points: TrailPoint[],
  startedAt: string,
  endedAt: string,
): TrailPoint[] {
  const from = new Date(startedAt).getTime();
  const to = new Date(endedAt).getTime();
  if (Number.isNaN(from) || Number.isNaN(to)) return [];
  return points.filter((point) => {
    const at = new Date(point.recorded_at).getTime();
    return !Number.isNaN(at) && at >= from && at <= to;
  });
}

/** Speeds at or below this (mph) are a truck sitting still, not cruising. */
const MOVING_MPH = 3;

/**
 * The trip's cruising speed in mph — the median of the moving fixes.
 *
 * Median, not mean, because a trail is full of zeroes (lights, scales, the
 * receiver) that would drag an average down and inflate every "time lost"
 * figure computed from it. Null when nothing on the trail was moving.
 */
export function trailCruiseMph(points: TrailPoint[]): number | null {
  const moving = points
    .map((point) => (point.speed_kph == null ? null : point.speed_kph * MPH_PER_KPH))
    .filter((mph): mph is number => mph != null && mph > MOVING_MPH)
    .sort((a, b) => a - b);
  if (moving.length === 0) return null;
  const mid = Math.floor(moving.length / 2);
  return moving.length % 2 === 0 ? (moving[mid - 1]! + moving[mid]!) / 2 : moving[mid]!;
}

/**
 * Which feed a *stored* price was computed from (BAC-387). Telematics polls on
 * a ~10-minute beat, so its path is straight-lined between fixes and its
 * mileage is a floor, not a measurement — which is why the badge says `≥`.
 * Null on a legacy row, per the backend's off-route contract (`docs/guides/load-map-layers.md`).
 */
export type ExcursionSource = "phone" | "telematics";

/**
 * How much a row's numbers can be trusted — the whole point of BAC-387.
 *
 *  - `stored` — the backend priced this excursion the moment it closed, over
 *    the full unstrided fix set and against the route version that was live at
 *    the time. Exact, immutable, safe to quote in a report. Renders plain.
 *  - `estimated` — no stored price, and no feed on the row either, so it
 *    closed before BAC-387 shipped (there is deliberately no backfill). The
 *    browser's own arithmetic stands in, and the `≈` says so.
 *  - `ongoing` — no stored price but the row *does* name a feed, so this is a
 *    live excursion the truck has not rejoined from yet. Nothing to price:
 *    `load-map.md` §6 rule 3 is explicit that this reads "ongoing" and must
 *    **not** borrow the `≈` estimate.
 */
export type ExcursionPricing = "stored" | "estimated" | "ongoing";

export interface ExcursionCost {
  /** Miles actually driven between leaving the line and rejoining it. */
  actualMiles: number | null;
  /** Miles the dispatched line covers over the same stretch — null with no line. */
  plannedMiles: number | null;
  /** `actual − planned`, floored at zero. Null when there is no planned line. */
  extraMiles: number | null;
  /**
   * Seconds the detour cost. Stored rows carry the backend's figure; estimated
   * rows compute the excursion's wall-clock duration minus the time the
   * planned stretch would have taken at cruising speed, clamped to
   * `[0, duration_s]` because a detour cannot cost more time than it took.
   *
   * That shape handles the awkward case an `extraMiles / speed` estimate gets
   * wrong — a truck parked off route drives no extra miles but still loses the
   * whole window, and here `plannedMiles ≈ 0` makes the answer come out right.
   */
  lostSeconds: number | null;
  pricing: ExcursionPricing;
  /** The feed behind the row, stored or not. Null only on a legacy row. */
  source: ExcursionSource | null;
}

/** `source` narrowed to the two values the backend documents; anything else is legacy. */
export function excursionSource(raw: string | null | undefined): ExcursionSource | null {
  return raw === "phone" || raw === "telematics" ? raw : null;
}

/**
 * The backend's own price for this excursion, or null when it does not have
 * one.
 *
 * Rule 1 of `load-map.md` §6 is "all four or none", so a row missing any of
 * the four is a backend bug rather than a partial answer — and half-trusting
 * it would put an authoritative-looking number on screen that nothing
 * computed. Treated as unpriced instead, which routes it to the estimate.
 */
function storedCost(segment: OffRouteSegment): ExcursionCost | null {
  const { actual_miles, planned_miles, extra_miles, lost_seconds } = segment;
  if (actual_miles == null || planned_miles == null || extra_miles == null) return null;
  if (lost_seconds == null) return null;
  return {
    actualMiles: actual_miles,
    plannedMiles: planned_miles,
    extraMiles: extra_miles,
    lostSeconds: lost_seconds,
    pricing: "stored",
    source: excursionSource(segment.source),
  };
}

/**
 * Whether the row carries no price at all, as opposed to a broken half of one.
 *
 * The difference matters: **all four null** on a row that names a feed is an
 * excursion still under way, which reads "ongoing"; **some** of the four
 * present is rule 1 being violated, which falls through to the estimate. Both
 * fail `storedCost`, so they have to be told apart separately.
 */
function isWhollyUnpriced(segment: OffRouteSegment): boolean {
  return (
    segment.actual_miles == null &&
    segment.planned_miles == null &&
    segment.extra_miles == null &&
    segment.lost_seconds == null
  );
}

export function excursionCost(
  segment: OffRouteSegment,
  points: TrailPoint[],
  plannedLine: [number, number][] | null | undefined,
  cruiseMph: number | null,
): ExcursionCost {
  /* The stored price wins outright and the estimator never runs — it measures
     against the *currently active* route version, which on a trip that
     rerouted mid-haul is not the line this excursion was judged against. */
  const stored = storedCost(segment);
  if (stored) return stored;

  const source = excursionSource(segment.source);
  /* Wholly unpriced but the row names a feed → the truck is still out there.
     There is no `ended_at: null` to read (the field is required and
     non-nullable in the spec), and `source` is exactly the discriminator §6
     rule 4 hands us: null means the legacy derived row, anything else means a
     real feed. A *partly* priced row is not this — it is rule 1 being broken,
     and it belongs in the estimator below. */
  if (source && isWhollyUnpriced(segment)) {
    return {
      actualMiles: null,
      plannedMiles: null,
      extraMiles: null,
      lostSeconds: null,
      pricing: "ongoing",
      source,
    };
  }

  const window = pointsInWindow(points, segment.started_at, segment.ended_at);
  /* Fall back to the segment's own endpoints when striding left us too few
     fixes to trace — `off_route_segments` is computed over every fix, so the
     endpoints are always real even when the trail between them was thinned. */
  const path: LatLon[] =
    window.length > 1
      ? window.map((point) => ({ lat: point.lat, lon: point.lon }))
      : [
          { lat: segment.start_lat, lon: segment.start_lon },
          { lat: segment.end_lat, lon: segment.end_lon },
        ];

  const actualMiles = metresToMiles(pathMetres(path));
  const plannedMiles = plannedMilesBetween(
    plannedLine,
    { lat: segment.start_lat, lon: segment.start_lon },
    { lat: segment.end_lat, lon: segment.end_lon },
  );
  const extraMiles = plannedMiles === null ? null : Math.max(0, actualMiles - plannedMiles);

  const lostSeconds =
    plannedMiles === null || !cruiseMph
      ? null
      : Math.min(
          segment.duration_s,
          Math.max(0, segment.duration_s - (plannedMiles / cruiseMph) * 3600),
        );

  const estimated: ExcursionCost = {
    actualMiles,
    plannedMiles,
    extraMiles,
    lostSeconds,
    pricing: "estimated",
    source: null,
  };

  /* §8: a pre-feature row can carry a lateral distance in the thousands of
     kilometres, and an estimate built on it is worse than no estimate — it
     puts a confident `≈+2,485 mi` on the map that nothing real produced. The
     badge renders a dash for null, which is the honest answer. */
  if (isLegacyGarbage(segment, estimated)) {
    return {
      actualMiles: null,
      plannedMiles: null,
      extraMiles: null,
      lostSeconds: null,
      pricing: "estimated",
      source: null,
    };
  }
  return estimated;
}

/* ------------------------------------------------------------------ *
 * The empty leg
 * ------------------------------------------------------------------ */

/**
 * Longer than any single continuous drive a truck actually makes. Coast to
 * coast in the US is roughly 2,800 miles, so past this the number is broken
 * data — the backend's deadhead contract warns that pre-feature test trips
 * inflate `miles_driven` absurdly, and the same junk fixes inflate any
 * distance summed over them.
 */
const IMPOSSIBLE_TRAIL_MILES = 3_000;

/**
 * Whether a distance derived from fixes is worth putting on screen.
 *
 * Applied wherever such a figure is *quoted*, not just in one place: a guard
 * that hides junk on one surface and prints it on another is worse than no
 * guard, because the two disagree and the user has to decide which lied. A
 * teleporting legacy fix makes both the summary and the hovered run absurd.
 */
export function isCredibleTrailMiles(miles: number | null | undefined): boolean {
  return miles != null && Number.isFinite(miles) && miles >= 0 && miles <= IMPOSSIBLE_TRAIL_MILES;
}

/**
 * The miles actually driven empty, or null when there is nothing credible to
 * show.
 *
 * Null covers three different "no answer" cases and deliberately does not
 * distinguish them for the caller, because all three render the same: no
 * summary at all (a trip with no waypoints or no fixes), no distance computed,
 * and a legacy figure too large to be real.
 */
export function deadheadDrivenMiles(deadhead: TrailDeadhead | null | undefined): number | null {
  const miles = deadhead?.miles_driven;
  return isCredibleTrailMiles(miles) ? (miles as number) : null;
}

/**
 * Where the empty leg began — the first vertex of the first deadhead run, or
 * null when the trail has none.
 *
 * Read off the runs rather than the `deadhead` summary on purpose: the summary
 * carries `started_at`, a timestamp, not a position. Taking it from the same
 * geometry the grey line is drawn from means the start marker and the line it
 * heads can never point at different places.
 */
export function deadheadStartCoord(lines: TrailLine[]): [number, number] | null {
  const run = lines.find((line) => line.state === DEADHEAD_STATE);
  return run?.coordinates[0] ?? null;
}

/**
 * Whether an excursion happened on the **empty leg**.
 *
 * `off_route_segments` carries no `leg` of its own, so this reads it off the
 * fixes inside the excursion's own window — the same `leg` the backend stamped
 * on those points. That is correlation, not computation: nothing here decides
 * whether the truck was off route, only which leg it was on when the backend
 * said it was.
 *
 * It matters because a deadhead excursion is not a wrong turn. Its
 * `deviation_state` was matched against a line the truck had not joined, so the
 * trail deliberately draws it grey — and pinning a red "+12 mi" price on top of
 * that grey line has the map arguing with itself.
 *
 * Interim: when the backend puts `leg` on the segment itself (plan T11b), read
 * that instead and delete this.
 */
export function isDeadheadExcursion(segment: OffRouteSegment, points: TrailPoint[]): boolean {
  const window = pointsInWindow(points, segment.started_at, segment.ended_at);
  if (window.length === 0) return false;
  /* Every fix, not most: a window that straddles the handoff is the moment the
     truck picked up, and the loaded half of it is a real deviation. */
  return window.every((point) => point.leg === "deadhead");
}

/**
 * True while the truck is still running empty — `ended_at: null` means it has
 * not reached the trip's first covered stop yet (rule 2). Worth saying out
 * loud: an empty-leg figure that is still growing is not a final number.
 */
export function isDeadheadOngoing(deadhead: TrailDeadhead | null | undefined): boolean {
  return Boolean(deadhead) && !deadhead?.ended_at;
}

/* ------------------------------------------------------------------ *
 * The legacy sanity guard
 * ------------------------------------------------------------------ */

/**
 * A lateral distance no truck on a US highway has ever been from its route.
 * The backend's off-route contract suggests exactly this bar: pre-feature fixes can
 * carry a `max_lateral_m` in the thousands of kilometres, which is a broken
 * map-match rather than a detour.
 */
const IMPOSSIBLE_LATERAL_M = 50_000;

/**
 * Whether a row's numbers are physically possible.
 *
 * Only ever applied to rows we are about to *estimate*: a stored row went
 * through the real state machine, so its numbers are true by construction and
 * second-guessing them would be the frontend overruling the backend — exactly
 * what §1 forbids.
 *
 * Two impossibilities, both from §8:
 *  - further off the line than `IMPOSSIBLE_LATERAL_M`;
 *  - more time lost than the excursion itself lasted, which no arithmetic over
 *    real fixes can produce.
 */
export function isLegacyGarbage(segment: OffRouteSegment, cost: ExcursionCost): boolean {
  if (cost.pricing === "stored") return false;
  if ((segment.max_lateral_m ?? 0) > IMPOSSIBLE_LATERAL_M) return true;
  return cost.lostSeconds != null && cost.lostSeconds > segment.duration_s;
}

/**
 * What every confirmed excursion on this trip cost, in miles and in time —
 * one `ExcursionCost` per segment, in the same order.
 *
 * The cruising speed is measured once over the whole trail rather than per
 * excursion, so two detours on one trip are priced against the same yardstick.
 * Rows the backend already priced ignore it entirely.
 */
export function trailCost(
  segments: OffRouteSegment[],
  points: TrailPoint[],
  plannedLine: [number, number][] | null | undefined,
): ExcursionCost[] {
  const cruiseMph = trailCruiseMph(points);
  return segments.map((segment) => excursionCost(segment, points, plannedLine, cruiseMph));
}

/* ------------------------------------------------------------------ *
 * Formatting
 * ------------------------------------------------------------------ */

/**
 * The one character in front of a detour figure that says how much to trust
 * it — the backend's off-route contract is emphatic that this is not decoration:
 *
 *  - `≈` the browser guessed (legacy row);
 *  - `≥` the backend measured, but off ~10-minute telematics polls that
 *    straight-line the path, so the true figure is higher;
 *  - nothing at all — exact, immutable, quotable.
 *
 * A stored number must never wear the tilde, which is the single easiest way
 * to make BAC-387 look like it never shipped.
 */
export function pricingMarker(cost: {
  pricing: ExcursionPricing;
  source: ExcursionSource | null;
}): "≈" | "≥" | "" {
  if (cost.pricing === "estimated") return "≈";
  return cost.source === "telematics" ? "≥" : "";
}

/** What the numbers actually measure — §6 "Methodology", as hover copy. */
export function pricingTooltip(cost: {
  pricing: ExcursionPricing;
  source: ExcursionSource | null;
}): string {
  if (cost.pricing === "ongoing") {
    return "The truck has not rejoined the route yet — this excursion is priced the moment it closes.";
  }
  if (cost.pricing === "estimated") {
    return (
      "Estimated in this browser: this excursion closed before detour pricing shipped, so it is " +
      "measured against the route version active now — not the one it was driven against — and " +
      "timed at the trip's median cruising speed. Good enough to act on, wrong to quote."
    );
  }
  const exact =
    "Measured when the truck rejoined: the driven path over every fix, against the length of the " +
    "dispatched line between the leave and rejoin points. Time lost is that gap at the trip's " +
    "median moving speed. Computed once and never recomputed.";
  return cost.source === "telematics"
    ? `${exact} The feed polls about every 10 minutes, so the path is straight-lined between fixes — the real figure is at least this.`
    : exact;
}

/** `12.4 mi` — detour surcharges are small, so one decimal earns its place. */
export function formatDetourMiles(miles: number | null | undefined): string {
  if (miles == null || Number.isNaN(miles)) return "—";
  return `${miles.toLocaleString("en-US", { maximumFractionDigits: 1 })} mi`;
}

/** `6m 52s` / `1h 12m` — an excursion's duration or the time it cost. */
export function formatDetourDuration(seconds: number | null | undefined): string {
  if (seconds == null || Number.isNaN(seconds)) return "—";
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

/** `5:20 PM → 8:05 AM` — the trail tooltip's window (12-hour, Figma 3552:64035). */
export function formatTrailWindow(
  startedAt: string | null | undefined,
  endedAt: string | null | undefined,
): string | null {
  const time = (value: string | null | undefined): string | null => {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? null
      : date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  };
  const from = time(startedAt);
  const to = time(endedAt);
  return from && to ? `${from} → ${to}` : null;
}
