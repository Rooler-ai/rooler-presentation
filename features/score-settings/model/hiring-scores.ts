import type { FieldNamesMarkedBoolean } from "react-hook-form";

import type {
  HiringScoresInspectionTruckDefects,
  HiringScoresSave,
  ScoreSettingsRead,
  ScoreSettingsUpdate,
} from "@/shared/api/generated/models";
import type { HiringScoresFormValues } from "@/shared/schemas";

import type { ScorePositionType } from "./position-types";

/**
 * The hiring score and driver safety score settings of one position type —
 * `/scores/settings` `position_types.<type>` (handoff
 * docs/guides/tasks/handoff/scores-frontend-handoff.md "Score settings", keys and
 * ranges in docs/guides/hr/11-settings-pipeline.md "Scores", tunables in 14).
 */

export type HiringScoresValues = HiringScoresFormValues;
export type SafetyWeightKey = keyof HiringScoresValues["safety_weights"];
export type HiringWeightKey = keyof HiringScoresValues["hiring_weights"];
export type DeductionKey = keyof HiringScoresValues["deductions"];
export type InspectionTruckDefects = HiringScoresInspectionTruckDefects;

export const DEDUCTION_KEYS: readonly DeductionKey[] = [
  "major",
  "suspension",
  "serious",
  "moving",
  "non_moving",
  "accident_at_fault",
  "accident_not_at_fault",
  "psp_crash",
  "psp_oos_inspection",
  "psp_inspection_violation",
];

/** Backend defaults (DEFAULT_SCORES) — the GET fills every key; the mapper still falls back key by key. */
export const DEFAULT_HIRING_SCORES: HiringScoresValues = {
  hiring_weights: { mvr: 60, psp: 40 },
  hiring_pass_mark: 75,
  safety_weights: { driving: 60, inspections: 25, mvr: 10, psp: 5 },
  deductions: {
    major: 25,
    suspension: 20,
    serious: 15,
    moving: 5,
    non_moving: 2,
    accident_at_fault: 10,
    accident_not_at_fault: 3,
    psp_crash: 10,
    psp_oos_inspection: 10,
    psp_inspection_violation: 5,
  },
  psp_fade_after_first_year: false,
  inspection_truck_defects: "half",
  inspection_points_per_violation_point: 4,
};

/** `inspection_points_per_violation_point` — the backend accepts 0–25. */
export const POINTS_PER_VIOLATION_POINT_RANGE = { min: 0, max: 25 } as const;

/** The scalar keys sent on their own when changed (`safety_weights` / `hiring_weights` go whole). */
const SCALAR_KEYS = [
  "hiring_pass_mark",
  "psp_fade_after_first_year",
  "inspection_truck_defects",
  "inspection_points_per_violation_point",
] as const satisfies readonly (keyof HiringScoresValues)[];

export type WeightRowDef<K extends string> = { key: K; label: string };

/**
 * Driver safety score sources (guide 14), in the design's order. The design labels
 * `driving` "Samsara safety"; the source is Rooler's driving score from any
 * telematics provider (Samsara, Motive), so the label stays neutral.
 */
export const SAFETY_WEIGHT_ROWS: readonly WeightRowDef<SafetyWeightKey>[] = [
  { key: "driving", label: "Driving score" },
  { key: "inspections", label: "Roadside inspections with you" },
  { key: "mvr", label: "MVR" },
  { key: "psp", label: "PSP report" },
];

export const HIRING_WEIGHT_ROWS: readonly WeightRowDef<HiringWeightKey>[] = [
  { key: "mvr", label: "MVR" },
  { key: "psp", label: "PSP report" },
];

export const TRUCK_DEFECT_OPTIONS: readonly { value: InspectionTruckDefects; label: string }[] = [
  { value: "none", label: "Not at all" },
  { value: "half", label: "At half" },
  { value: "full", label: "Fully" },
];

/** "Total 100%". */
export const weightsTotalLabel = (total: number): string => `Total ${total}%`;

const sameNumber = (a: unknown, b: unknown) =>
  a === b || (typeof a === "number" && typeof b === "number" && Number.isNaN(a) && Number.isNaN(b));

/** True when any weight differs from the loaded one (NaN = NaN). */
export const weightsChanged = (
  current: Partial<Record<string, number>> | undefined,
  saved: Partial<Record<string, number>> | undefined,
): boolean => {
  const keys = new Set([...Object.keys(current ?? {}), ...Object.keys(saved ?? {})]);
  for (const key of keys) {
    if (!sameNumber(current?.[key], saved?.[key])) return true;
  }
  return false;
};

type ScoresLike = Partial<
  Pick<
    HiringScoresValues,
    | "psp_fade_after_first_year"
    | "inspection_truck_defects"
    | "inspection_points_per_violation_point"
  > & { safety_weights: Partial<Record<string, number>> }
>;

/**
 * True when a Save would recompute the company's driver safety scores: the safety
 * weights, the PSP fade, the truck-defects weight or the points per violation point
 * differ from the loaded values.
 */
export const safetyScoreChanged = (
  current: ScoresLike | undefined,
  saved: ScoresLike | undefined,
): boolean =>
  weightsChanged(current?.safety_weights, saved?.safety_weights) ||
  current?.psp_fade_after_first_year !== saved?.psp_fade_after_first_year ||
  current?.inspection_truck_defects !== saved?.inspection_truck_defects ||
  !sameNumber(
    current?.inspection_points_per_violation_point,
    saved?.inspection_points_per_violation_point,
  );

// ── read → form ─────────────────────────────────────────────────────────────────

type Loose = Record<string, unknown>;

const objectOf = (value: unknown): Loose =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Loose) : {};

const numberOr = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const boolOr = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback;

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/**
 * `GET /scores/settings` → the form of one position type. The backend fills every
 * key with its default; a position type or key missing from the read still falls
 * back to the defaults key by key.
 */
export const hiringScoresToFormValues = (
  read: Pick<ScoreSettingsRead, "position_types"> | undefined,
  positionType: ScorePositionType,
): HiringScoresValues => {
  const scores = objectOf(read?.position_types?.[positionType]);
  const hiring = objectOf(scores.hiring_weights);
  const safety = objectOf(scores.safety_weights);
  const deductions = objectOf(scores.deductions);
  const d = DEFAULT_HIRING_SCORES;
  return {
    hiring_weights: {
      mvr: numberOr(hiring.mvr, d.hiring_weights.mvr),
      psp: numberOr(hiring.psp, d.hiring_weights.psp),
    },
    hiring_pass_mark: numberOr(scores.hiring_pass_mark, d.hiring_pass_mark),
    safety_weights: {
      // `samsara` is the pre-2026-10-22 alias of `driving`.
      driving: numberOr(safety.driving ?? safety.samsara, d.safety_weights.driving),
      inspections: numberOr(safety.inspections, d.safety_weights.inspections),
      mvr: numberOr(safety.mvr, d.safety_weights.mvr),
      psp: numberOr(safety.psp, d.safety_weights.psp),
    },
    deductions: Object.fromEntries(
      DEDUCTION_KEYS.map((key) => [key, numberOr(deductions[key], d.deductions[key])]),
    ) as HiringScoresValues["deductions"],
    psp_fade_after_first_year: boolOr(
      scores.psp_fade_after_first_year,
      d.psp_fade_after_first_year,
    ),
    inspection_truck_defects: oneOf(
      scores.inspection_truck_defects,
      ["none", "half", "full"] as const,
      d.inspection_truck_defects,
    ),
    inspection_points_per_violation_point: numberOr(
      scores.inspection_points_per_violation_point,
      d.inspection_points_per_violation_point,
    ),
  };
};

// ── form → PUT ──────────────────────────────────────────────────────────────────

type DirtyFields = Partial<Readonly<FieldNamesMarkedBoolean<HiringScoresValues>>>;

const hasDirtyLeaf = (node: unknown): boolean => {
  if (node === true) return true;
  if (node && typeof node === "object") return Object.values(node).some(hasDirtyLeaf);
  return false;
};

/**
 * The form → `PUT /scores/settings` `{position_types: {<type>: …}}` with only what
 * changed (the backend merges the rest key by key):
 *
 * - `safety_weights` and `hiring_weights` go whole when any of their weights
 *   changed — `safety_weights` is replaced whole (a source left out is 0), and the
 *   backend checks that the weights sent add up to 100;
 * - `deductions` sends only the changed deductions;
 * - every other key only when it changed.
 *
 * `null` when nothing changed.
 */
export const hiringScoresToUpdate = (
  values: HiringScoresValues,
  dirtyFields: DirtyFields,
  positionType: ScorePositionType,
): ScoreSettingsUpdate | null => {
  const scores: HiringScoresSave = {};
  if (hasDirtyLeaf(dirtyFields.safety_weights))
    scores.safety_weights = { ...values.safety_weights };
  if (hasDirtyLeaf(dirtyFields.hiring_weights))
    scores.hiring_weights = { ...values.hiring_weights };
  const deductions = DEDUCTION_KEYS.filter((key) => hasDirtyLeaf(dirtyFields.deductions?.[key]));
  if (deductions.length > 0) {
    scores.deductions = Object.fromEntries(deductions.map((key) => [key, values.deductions[key]]));
  }
  for (const key of SCALAR_KEYS) {
    if (!hasDirtyLeaf(dirtyFields[key])) continue;
    (scores as Record<string, unknown>)[key] = values[key];
  }
  if (Object.keys(scores).length === 0) return null;
  return { position_types: { [positionType]: scores } };
};
