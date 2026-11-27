/**
 * Canonical status config for load-board — aligned with the status select cell.
 *
 * Single source of truth for load/trip status color + human label.
 */

export interface LoadStatusConfigEntry {
  value: string;
  label: string;
  color: string;
}

export const LOAD_STATUS_CONFIG: readonly LoadStatusConfigEntry[] = [
  { value: "created", label: "Created", color: "#6b7280" },
  { value: "assigned", label: "Assigned", color: "#f59e0b" },
  /* yellow-600: still reads as yellow, but dark enough for text and a dot on
     a white surface. The board's `#F9E4B0` is a cell FILL (live-board status
     select) and is nearly invisible used that way. */
  { value: "dispatched", label: "Dispatched", color: "#ca8a04" },
  { value: "enroute", label: "Enroute", color: "#105293" },
  { value: "completed", label: "Completed", color: "#0b8a08" },
  { value: "cancelled", label: "Cancelled", color: "#ef4444" },
] as const;

/**
 * Derive the effective status label/color from raw load status + trip status.
 * Mirrors the logic from the legacy dispatch table:
 *   - load.status wins when terminal (completed/cancelled/delivered)
 *   - otherwise trip.trip_status drives the "enroute/dispatched/assigned" bucket
 *   - fallback — "created"
 */
export const getEffectiveLoadStatus = (
  loadStatus: string | null | undefined,
  tripStatus: string | null | undefined,
): string => {
  const ls = (loadStatus || "").toLowerCase();
  const ts = (tripStatus || "").toLowerCase();

  if (ls === "cancelled") return "cancelled";
  if (ls === "completed" || ls === "delivered") return "completed";
  if (ts === "enroute") return "enroute";
  if (ts === "dispatched") return "dispatched";
  if (ts === "assigned") return "assigned";
  return "created";
};

/**
 * Whether the load is over — delivered and closed, or called off.
 *
 * The point of asking is that live tracking stops meaning anything here: a
 * finished load's truck has long since driven somewhere else, so a "where is
 * it" pin on that page is not stale data, it is the wrong truck's whereabouts
 * attached to the wrong job.
 *
 * `delivered` is folded into `completed` for the same reason
 * `getEffectiveLoadStatus` folds it: it is the older spelling of the same
 * terminal state, and a load carrying it must not read as still running.
 */
export const isLoadFinished = (status: string | null | undefined): boolean => {
  const value = (status || "").toLowerCase();
  /* `canceled` is not a status the API sends — `LoadChangeStatusEnum` is
     ["completed", "cancelled"] — but it is matched anyway because the two
     failure modes are not symmetric: missing a spelling puts a live truck on a
     called-off load, which is the bug this guard exists to prevent, while
     matching a spelling that never arrives costs nothing and can collide with
     no other status. */
  return (
    value === "completed" || value === "cancelled" || value === "canceled" || value === "delivered"
  );
};

/**
 * Whether the **trip** is over, independent of its load.
 *
 * A relay load stays `enroute` while its earlier legs are already `completed`
 * — the truck that ran leg 1 handed off days ago and is on somebody else's
 * freight now. Asking the load alone would leave live tracking switched on for
 * that finished leg, which is precisely the wrong-truck-under-this-name problem
 * the load-level check exists to prevent. Every surface it gates renders for
 * the SELECTED trip, so the trip has to be asked too.
 */
export const isTripFinished = (tripStatus: string | null | undefined): boolean => {
  const value = (tripStatus || "").toLowerCase();
  return value === "completed" || value === "cancelled" || value === "canceled";
};

export const getLoadStatusInfo = (status: string): { color: string; label: string } => {
  const hit = LOAD_STATUS_CONFIG.find((s) => s.value === status);
  if (hit) return { color: hit.color, label: hit.label };
  return { color: "#6b7280", label: status };
};

/**
 * Status pill config for the AR available-loads picker, in the AP badge's
 * shape (label + text colour class + optional check). Eligibility is
 * completed-only server-side, so `completed` is the case that actually renders;
 * the rest are kept so an unexpected status still reads sensibly.
 */
export interface ArAvailableLoadStatusConfig {
  label: string;
  textClassName: string;
  showCheck?: boolean;
}

export const AR_AVAILABLE_LOAD_STATUS_CONFIG: Record<string, ArAvailableLoadStatusConfig> = {
  created: { label: "Created", textClassName: "text-slate-600" },
  assigned: { label: "Assigned", textClassName: "text-amber-700" },
  dispatched: { label: "Dispatched", textClassName: "text-amber-700" },
  enroute: { label: "Enroute", textClassName: "text-sky-700" },
  completed: { label: "Completed", textClassName: "text-emerald-700", showCheck: true },
  cancelled: { label: "Cancelled", textClassName: "text-rose-700" },
};
