/**
 * Pure derivations for the "activity" group (§12 watch, §16 activity, §18 map,
 * §19 shippers). No React, no DOM — unit-tested in `activity-format.test.ts`.
 */

import type {
  ActivityCategory,
  // Module-path name while `ActivityCounts` also names a claims schema.
  AppSafetyCarriersSchemasActivityActivityCounts as ActivityCounts,
  ActivityEvent,
  ActivitySeverity,
  MapPoint,
  MapStateCount,
} from "@/shared/api/generated/models";

import { DASH, formatCount } from "../../lib/format";

// ── §16 activity ────────────────────────────────────────────────────────────

/** Chip order and labels (activity_*.png). */
export const ACTIVITY_CATEGORIES: readonly { value: ActivityCategory; label: string }[] = [
  { value: "all", label: "All" },
  { value: "authority", label: "Authority" },
  { value: "insurance", label: "Insurance" },
  { value: "fleet_ops", label: "Fleet & Ops" },
  { value: "contact_identity", label: "Contact & Identity" },
  { value: "safety", label: "Safety" },
];

/**
 * The chips to show: "All" and the active one always, the rest only when
 * they have events — a "Fleet & Ops 0" chip is a dead end.
 */
export function activityChips(
  counts: ActivityCounts | null | undefined,
  active: ActivityCategory,
): { value: ActivityCategory; label: string; count: number }[] {
  return ACTIVITY_CATEGORIES.map((c) => ({ ...c, count: counts?.[c.value] ?? 0 })).filter(
    (c) => c.value === "all" || c.value === active || c.count > 0,
  );
}

/** Dot + pill colours per `severity` (token classes only). */
export const SEVERITY_TONE: Record<ActivitySeverity, { dot: string; pill: string }> = {
  info: { dot: "bg-chart-1", pill: "bg-chart-1/10 text-chart-1" },
  positive: { dot: "bg-accent-green", pill: "bg-accent-green/10 text-accent-green" },
  warning: { dot: "bg-accent-orange", pill: "bg-accent-orange/15 text-accent-orange" },
  critical: { dot: "bg-accent-red", pill: "bg-accent-red/10 text-accent-red" },
};

export const severityTone = (severity: string | null | undefined) =>
  SEVERITY_TONE[(severity ?? "info") as ActivitySeverity] ?? SEVERITY_TONE.info;

const MINUS = "−";

/** `-215` → "−215", `10` → "+10", `0` → "0". */
export function formatSignedDelta(delta: number): string {
  if (delta === 0) return "0";
  return `${delta > 0 ? "+" : MINUS}${formatCount(Math.abs(delta))}`;
}

const blankToNull = (v: string | null | undefined) => (v && v.trim() !== "" ? v.trim() : null);

/**
 * The row's subtitle. A numeric change reads "310 → 95 ▼ −215" (handoff §16);
 * any other old/new pair reads "old → new" with "—" for a side FMCSA left
 * blank; otherwise the backend's `detail`, or "—".
 */
export function activityChangeLine(
  event: Pick<
    ActivityEvent,
    "old_value" | "new_value" | "delta" | "direction" | "detail" | "field"
  >,
): string {
  const oldValue = blankToNull(event.old_value);
  const newValue = blankToNull(event.new_value);
  if (typeof event.delta === "number" && Number.isFinite(event.delta)) {
    const arrow = event.direction === "up" ? "▲" : event.direction === "down" ? "▼" : null;
    const pair = `${oldValue ?? DASH} → ${newValue ?? DASH}`;
    return [pair, arrow, formatSignedDelta(event.delta)].filter(Boolean).join(" ");
  }
  const detail = blankToNull(event.detail);
  if (detail) return detail;
  if (event.field && (oldValue || newValue)) return `${oldValue ?? DASH} → ${newValue ?? DASH}`;
  return DASH;
}

/** "Showing 51–100 of 216". */
export function pageRangeLabel(offset: number, shown: number, total: number): string {
  if (total === 0 || shown === 0) return `0 of ${formatCount(total)}`;
  return `${formatCount(offset + 1)}–${formatCount(offset + shown)} of ${formatCount(total)}`;
}

// ── §12 alert kinds ─────────────────────────────────────────────────────────

export const DEFAULT_ALERT_KINDS = [
  "allowed_to_operate_changed",
  "out_of_service_order",
  "authority_event",
  "revocation",
  "insurance_filed",
  "insurance_ended",
  "insurance_rejected",
  "out_of_service_inspection",
  "new_crash",
  "census_changed",
  "process_agent_changed",
  "record_removed_by_fmcsa",
] as const;

export const OPT_IN_ALERT_KINDS = ["new_inspection", "sms_changed"] as const;

export const ALERT_KIND_LABELS: Record<string, string> = {
  allowed_to_operate_changed: "Allowed to operate changed",
  out_of_service_order: "Out-of-service order",
  authority_event: "Authority granted / changed",
  revocation: "Authority revoked",
  insurance_filed: "Insurance filed",
  insurance_ended: "Insurance ended",
  insurance_rejected: "Insurance rejected",
  out_of_service_inspection: "Out-of-service inspection",
  new_crash: "New crash",
  census_changed: "Census (MCS-150) changed",
  process_agent_changed: "Process agent changed",
  record_removed_by_fmcsa: "Record removed by FMCSA",
  new_inspection: "Every new inspection",
  sms_changed: "SMS scores changed",
};

export const alertKindLabel = (kind: string) => ALERT_KIND_LABELS[kind] ?? kind.replace(/_/g, " ");

/**
 * What to send as `alert_kinds`: `null` when the pick is exactly the default
 * set (the watch then follows the backend's defaults as they evolve),
 * otherwise the picked kinds in the form's order.
 */
export function alertKindsPayload(selected: Iterable<string>): string[] | null {
  const picked = new Set(selected);
  const isDefault =
    picked.size === DEFAULT_ALERT_KINDS.length && DEFAULT_ALERT_KINDS.every((k) => picked.has(k));
  if (isDefault) return null;
  const known = [...DEFAULT_ALERT_KINDS, ...OPT_IN_ALERT_KINDS] as readonly string[];
  return [...known.filter((k) => picked.has(k)), ...[...picked].filter((k) => !known.includes(k))];
}

// ── §19 shippers ────────────────────────────────────────────────────────────

/** "Amazon Logistics" → "A"; blank → "?". */
export const shipperInitial = (name: string) => name.trim().charAt(0).toUpperCase() || "?";

export interface PackedBubble {
  x: number;
  y: number;
  r: number;
}

/**
 * Deterministic bubble packing: areas proportional to `values`, biggest
 * first, each placed at the first point along an outward spiral where it
 * touches nothing already placed. Returned in input order, centred on (0, 0)
 * in arbitrary units — the caller fits the extent into its viewBox. Fine for
 * the ≤ 50 shippers we draw (O(n² · steps)).
 */
export function packBubbles(values: readonly number[], gap = 0.04): PackedBubble[] {
  const max = Math.max(0, ...values);
  if (max <= 0) return values.map(() => ({ x: 0, y: 0, r: 0 }));
  const radii = values.map((v) => (v > 0 ? Math.sqrt(v / max) : 0));
  const order = radii.map((_, i) => i).sort((a, b) => radii[b]! - radii[a]! || a - b);
  const placed: (PackedBubble | undefined)[] = Array.from({ length: values.length });
  const done: PackedBubble[] = [];

  for (const index of order) {
    const r = radii[index]!;
    if (r === 0) {
      placed[index] = { x: 0, y: 0, r: 0 };
      continue;
    }
    let spot: PackedBubble = { x: 0, y: 0, r };
    if (done.length > 0) {
      // Archimedean spiral: radius grows `step` per radian.
      const step = 0.02;
      for (let t = 0; t < 4000; t += 0.05) {
        const candidate = { x: step * t * Math.cos(t), y: step * t * Math.sin(t), r };
        const clear = done.every(
          (b) => Math.hypot(b.x - candidate.x, b.y - candidate.y) >= b.r + r + gap,
        );
        if (clear) {
          spot = candidate;
          break;
        }
      }
    }
    placed[index] = spot;
    done.push(spot);
  }
  return placed as PackedBubble[];
}

/** Bounding box of packed bubbles (zero-size ones ignored). */
export function bubbleExtent(bubbles: readonly PackedBubble[]) {
  const live = bubbles.filter((b) => b.r > 0);
  if (!live.length) return { minX: -1, minY: -1, width: 2, height: 2 };
  const minX = Math.min(...live.map((b) => b.x - b.r));
  const maxX = Math.max(...live.map((b) => b.x + b.r));
  const minY = Math.min(...live.map((b) => b.y - b.r));
  const maxY = Math.max(...live.map((b) => b.y + b.r));
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

// ── §18 inspection map ──────────────────────────────────────────────────────

/** One look per point: inspections by `outcome`, crashes by `severity`. */
export type MapPointLook =
  | "clean"
  | "violations"
  | "out_of_service"
  | "crash_fatal"
  | "crash_injury"
  | "crash_tow_away"
  | "crash_other";

export const MAP_POINT_LOOKS: readonly { look: MapPointLook; label: string; token: string }[] = [
  { look: "clean", label: "Clean", token: "--accent-green" },
  { look: "violations", label: "Violations", token: "--accent-orange" },
  { look: "out_of_service", label: "Out of service", token: "--accent-red" },
  { look: "crash_tow_away", label: "Crash · tow-away", token: "--accent-violet" },
  { look: "crash_injury", label: "Crash · injury", token: "--chart-3" },
  { look: "crash_fatal", label: "Crash · fatal", token: "--chart-5" },
  { look: "crash_other", label: "Crash · property", token: "--accent-blue" },
];

export function mapPointLook(
  point: Pick<MapPoint, "kind" | "outcome" | "severity" | "out_of_service" | "violations">,
): MapPointLook {
  if (point.kind === "crash") {
    switch (point.severity) {
      case "fatal":
        return "crash_fatal";
      case "injury":
        return "crash_injury";
      case "tow_away":
        return "crash_tow_away";
      default:
        return "crash_other";
    }
  }
  if (point.outcome) return point.outcome;
  // Older rows without `outcome`: derive it from the flags FMCSA did give.
  if (point.out_of_service) return "out_of_service";
  if ((point.violations ?? 0) > 0) return "violations";
  return "clean";
}

export interface MapPointFeatureProps {
  look: MapPointLook;
  /** Index into the response's `points` — the tooltip reads the row from there. */
  i: number;
}

export interface MapPointCollection {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    properties: MapPointFeatureProps;
    geometry: { type: "Point"; coordinates: [number, number] };
  }[];
}

/**
 * The points as ONE GeoJSON source (one circle layer on the GPU, never a DOM
 * marker per record). Points without coordinates and hidden looks are left
 * out; crashes are listed last so they paint above inspections.
 */
export function mapPointsToGeoJson(
  points: readonly MapPoint[],
  visible: ReadonlySet<MapPointLook>,
): MapPointCollection {
  const features: MapPointCollection["features"] = [];
  const crashes: MapPointCollection["features"] = [];
  points.forEach((point, i) => {
    if (typeof point.lat !== "number" || typeof point.lon !== "number") return;
    const look = mapPointLook(point);
    if (!visible.has(look)) return;
    const feature = {
      type: "Feature" as const,
      properties: { look, i },
      geometry: { type: "Point" as const, coordinates: [point.lon, point.lat] as [number, number] },
    };
    (point.kind === "crash" ? crashes : features).push(feature);
  });
  return { type: "FeatureCollection", features: [...features, ...crashes] };
}

/** States ranked by inspections, each with a 0–1 shade relative to the busiest. */
export function rankStates(
  byState: readonly MapStateCount[],
): (MapStateCount & { inspections: number; shade: number })[] {
  const rows = byState.map((s) => ({ ...s, inspections: s.inspections ?? 0 }));
  const max = Math.max(0, ...rows.map((s) => s.inspections));
  return rows
    .sort((a, b) => b.inspections - a.inspections || a.state.localeCompare(b.state))
    .map((s) => ({ ...s, shade: max > 0 ? s.inspections / max : 0 }));
}
