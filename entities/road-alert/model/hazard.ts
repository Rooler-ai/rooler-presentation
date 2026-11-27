import {
  ROAD_ALERT_STAGES,
  roadAlertTime,
  type RoadAlertRow,
  type RoadAlertStage,
} from "./road-alert";

/**
 * One hazard on the road: the rows that share a `warning_key` on one trip,
 * reduced to where the hazard stands now. The list shows a row per hazard and
 * the map a pin per hazard, both from this.
 */
export interface RoadAlertHazard {
  /** Stable React / hover key: the trip plus the navigator's `warning_key`. */
  key: string;
  warningKey: string;
  tripUuid: string;
  loadUuid: string | null;
  truckUuid: string | null;
  kind: string;
  details: Record<string, unknown> | null;
  /** The latest row's stage; null when the backend sent a status we do not know. */
  stage: RoadAlertStage | null;
  /** The latest row's status as sent — what to humanise when `stage` is null. */
  status: string;
  /** Any of its rows was critical. */
  isCritical: boolean;
  /**
   * Judged against a stand-in truck: true when any of its rows says so, false
   * when a row says it was the real one — and `undefined` while no row says
   * either way (a hazard known only from the socket, which does not carry the
   * flag). Unknown is never read as "the real truck".
   */
  isDefaultTruck: boolean | undefined;
  /** What the navigator judged it against, from the newest row that says (REST only). */
  truckProfile: Record<string, unknown> | null;
  /** When it reached its current stage (the latest row's `recorded_at`). */
  recordedAt: string;
  /** Metres to the hazard at the latest row; null once passed or unknown. */
  distanceM: number | null;
  /**
   * Where to pin it: the truck's position when it REACHED the hazard (that is
   * the hazard's own spot), otherwise at its latest row. Null without usable
   * coordinates.
   */
  position: { latitude: number; longitude: number } | null;
  /** The latest row. */
  latest: RoadAlertRow;
  /** Every row, oldest first. */
  transitions: readonly RoadAlertRow[];
}

/**
 * After this long without a new row an unfinished hazard no longer counts as
 * "ahead of the truck": the phone never reported PASSED (the app was closed,
 * the route changed, the trip ended), and a red "critical ahead" must not hang
 * on the page for days. It keeps its last stage and sorts with the past ones.
 */
export const ROAD_ALERT_ACTIVE_WINDOW_MS = 3 * 60 * 60 * 1000;

const STAGE_RANK: Record<string, number> = { AHEAD: 0, REACHED: 1, PASSED: 2 };

export const toRoadAlertStage = (status: string): RoadAlertStage | null => {
  const upper = status.toUpperCase();
  return ROAD_ALERT_STAGES.find((stage) => stage === upper) ?? null;
};

/** Oldest first; rows of one instant in stage order, so PASSED wins a tie. */
const byTimeThenStage = (a: RoadAlertRow, b: RoadAlertRow): number =>
  roadAlertTime(a) - roadAlertTime(b) ||
  (STAGE_RANK[a.status.toUpperCase()] ?? -1) - (STAGE_RANK[b.status.toUpperCase()] ?? -1);

const positionOf = (row: RoadAlertRow | undefined): RoadAlertHazard["position"] =>
  row && row.latitude !== null && row.longitude !== null
    ? { latitude: row.latitude, longitude: row.longitude }
    : null;

const toHazard = (key: string, rows: RoadAlertRow[]): RoadAlertHazard => {
  const transitions = [...rows].sort(byTimeThenStage);
  const latest = transitions[transitions.length - 1]!;
  const newestFirst = [...transitions].reverse();
  const reached = newestFirst.find((row) => toRoadAlertStage(row.status) === "REACHED");
  const stage = toRoadAlertStage(latest.status);

  return {
    key,
    warningKey: latest.warning_key,
    tripUuid: latest.trip_uuid,
    loadUuid: latest.load_uuid ?? newestFirst.find((row) => row.load_uuid)?.load_uuid ?? null,
    truckUuid: latest.truck_uuid ?? newestFirst.find((row) => row.truck_uuid)?.truck_uuid ?? null,
    kind: latest.kind,
    // PASSED rows may come without details; the hazard keeps what it was told.
    details: newestFirst.find((row) => row.details)?.details ?? null,
    stage,
    status: latest.status,
    isCritical: transitions.some((row) => row.is_critical),
    isDefaultTruck: transitions.some((row) => row.is_default_truck === true)
      ? true
      : transitions.some((row) => row.is_default_truck === false)
        ? false
        : undefined,
    truckProfile: newestFirst.find((row) => row.truck_profile)?.truck_profile ?? null,
    recordedAt: latest.recorded_at,
    distanceM: stage === "PASSED" ? null : latest.distance_m,
    position: positionOf(reached) ?? positionOf(latest) ?? positionOf(newestFirst.find(positionOf)),
    latest,
    transitions,
  };
};

/**
 * Rows → one hazard per `warning_key` per trip (the navigator's key is only
 * promised stable through one warning's life, so the same key on another trip
 * is another hazard). The current stage is the latest row by `recorded_at`,
 * compared as instants — the list sends `Z`, the socket `+00:00`. Duplicate
 * uuids count once. Unordered: sort with {@link sortRoadAlertHazards}.
 */
export const groupRoadAlerts = (rows: readonly RoadAlertRow[]): RoadAlertHazard[] => {
  const seen = new Set<string>();
  const groups = new Map<string, RoadAlertRow[]>();

  for (const row of rows) {
    if (seen.has(row.uuid)) continue;
    seen.add(row.uuid);
    const key = `${row.trip_uuid}:${row.warning_key}`;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }

  return [...groups].map(([key, group]) => toHazard(key, group));
};

/**
 * The caller's knowledge that a hazard's drive is over — its trip or load has
 * finished — whatever the rows say. The phone often never sends PASSED for the
 * last hazards of a trip (the navigator stops at the destination), and the
 * entity knows nothing of trips and loads, so the page says it.
 */
export type RoadAlertEndedPredicate = (hazard: RoadAlertHazard) => boolean;

/**
 * Still ahead of (or at) the truck: not passed, heard from within
 * {@link ROAD_ALERT_ACTIVE_WINDOW_MS}, and not on a drive the caller knows is
 * over (`isEnded`). A status we do not know counts as not passed.
 */
export const isRoadAlertActive = (
  hazard: RoadAlertHazard,
  now: number,
  isEnded?: RoadAlertEndedPredicate,
): boolean =>
  hazard.stage !== "PASSED" &&
  now - roadAlertTime(hazard.latest) <= ROAD_ALERT_ACTIVE_WINDOW_MS &&
  !isEnded?.(hazard);

/** 0 — active and critical, 1 — active, 2 — passed, gone quiet or ended. */
const urgency = (
  hazard: RoadAlertHazard,
  now: number,
  isEnded?: RoadAlertEndedPredicate,
): number => (!isRoadAlertActive(hazard, now, isEnded) ? 2 : hazard.isCritical ? 0 : 1);

/** Active critical first, then active, then the past; newest first within each. */
export const sortRoadAlertHazards = (
  hazards: readonly RoadAlertHazard[],
  now: number,
  isEnded?: RoadAlertEndedPredicate,
): RoadAlertHazard[] =>
  [...hazards].sort(
    (a, b) =>
      urgency(a, now, isEnded) - urgency(b, now, isEnded) ||
      roadAlertTime(b.latest) - roadAlertTime(a.latest) ||
      a.key.localeCompare(b.key),
  );

/** How many hazards are critical and still ahead — the tab's badge. */
export const countActiveCritical = (
  hazards: readonly RoadAlertHazard[],
  now: number,
  isEnded?: RoadAlertEndedPredicate,
): number =>
  hazards.filter((hazard) => hazard.isCritical && isRoadAlertActive(hazard, now, isEnded)).length;

/**
 * The counts a summary line is built from. `isActive` is the list's own
 * predicate (`useRoadAlertHazards().isActive`), so the line agrees with the
 * rows under it. `unconfirmed` are the hazards that are no longer ahead but
 * were never reported PASSED (gone quiet, or their trip ended) — their rows
 * still read "Ahead" / "Reached", so they must not be counted as passed.
 */
export const countRoadAlertHazards = (
  hazards: readonly RoadAlertHazard[],
  isActive: (hazard: RoadAlertHazard) => boolean,
): { criticalAhead: number; ahead: number; passed: number; unconfirmed: number } => {
  const counts = { criticalAhead: 0, ahead: 0, passed: 0, unconfirmed: 0 };
  for (const hazard of hazards) {
    if (hazard.stage === "PASSED") counts.passed += 1;
    else if (!isActive(hazard)) counts.unconfirmed += 1;
    else if (hazard.isCritical) counts.criticalAhead += 1;
    else counts.ahead += 1;
  }
  return counts;
};

/** "2 critical ahead · 1 ahead · 4 passed · 1 not confirmed" — only the parts that are not zero. */
export const roadAlertSummaryParts = (
  hazards: readonly RoadAlertHazard[],
  isActive: (hazard: RoadAlertHazard) => boolean,
): string[] => {
  const counts = countRoadAlertHazards(hazards, isActive);
  return [
    counts.criticalAhead ? `${counts.criticalAhead} critical ahead` : null,
    counts.ahead ? `${counts.ahead} ahead` : null,
    counts.passed ? `${counts.passed} passed` : null,
    counts.unconfirmed ? `${counts.unconfirmed} not confirmed` : null,
  ].filter((part): part is string => part !== null);
};

/** The row that put the hazard into `stage`, the latest if it happened twice. */
export const transitionAt = (
  hazard: RoadAlertHazard,
  stage: RoadAlertStage,
): RoadAlertRow | undefined =>
  [...hazard.transitions].reverse().find((row) => toRoadAlertStage(row.status) === stage);

/**
 * Which trucks still drive on a stand-in profile: a truck counts when its
 * NEWEST hazard that says either way was judged against the default truck —
 * once the office fills the dimensions in, the next alert clears it, old rows
 * notwithstanding. A hazard known only from the socket (no flag yet) neither
 * sets nor clears it.
 * `flagged` is true even when the rows name no truck (`truckUuids` is then
 * empty and the caller links to the truck it knows).
 */
export const trucksCheckedAsDefault = (
  hazards: readonly RoadAlertHazard[],
): { flagged: boolean; truckUuids: string[] } => {
  const newestByTruck = new Map<string, RoadAlertHazard>();
  for (const hazard of hazards) {
    if (hazard.isDefaultTruck === undefined) continue;
    const truck = hazard.truckUuid ?? "";
    const newest = newestByTruck.get(truck);
    if (!newest || roadAlertTime(hazard.latest) > roadAlertTime(newest.latest)) {
      newestByTruck.set(truck, hazard);
    }
  }
  const flaggedTrucks = [...newestByTruck].filter(([, hazard]) => hazard.isDefaultTruck);
  return {
    flagged: flaggedTrucks.length > 0,
    truckUuids: flaggedTrucks.map(([truck]) => truck).filter(Boolean),
  };
};
