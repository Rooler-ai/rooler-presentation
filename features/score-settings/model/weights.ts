import type { FieldNamesMarkedBoolean } from "react-hook-form";
import { z } from "zod";

import type { ScoreSettingsRead, ScoreSettingsUpdate } from "@/shared/api/generated/models";

/**
 * The operating scores' weights (`GET` / `PUT /scores/settings`, handoff
 * docs/guides/tasks/handoff/scores-frontend-handoff.md "Weights"). Defaults and
 * source keys mirror the backend's `app/scores/_settings.py` `DEFAULT_WEIGHTS`.
 */
export const OPERATING_SCORE_KINDS = ["behavioral", "truck_health", "unit"] as const;
export type OperatingScoreKind = (typeof OPERATING_SCORE_KINDS)[number];

export const WEIGHTS_TOTAL = 100;

export const DEFAULT_OPERATING_WEIGHTS = {
  behavioral: { on_time: 45, pti: 25, communication: 15, easy_to_work_with: 15, hos: 0 },
  truck_health: { repairs: 30, maintenance: 20, faults: 20, pti: 15, defect_risk: 10, mpg: 5 },
  unit: { safety: 40, behavioral: 25, truck_health: 35 },
} as const satisfies Record<OperatingScoreKind, Record<string, number>>;

export type WeightRow = { key: string; label: string; description?: string };

/**
 * The inputs shown per score, in order. Behavioral `hos` (hours of service) is not
 * here: it isn't scored yet and must never look like a real factor, but it is kept
 * in the form and sent with its current value, so the total the backend checks
 * (every source sent, adding up to 100) is the total shown.
 */
export const OPERATING_WEIGHT_ROWS: Record<OperatingScoreKind, readonly WeightRow[]> = {
  behavioral: [
    { key: "on_time", label: "On-time arrivals" },
    { key: "pti", label: "Pre-trip inspections done" },
    { key: "communication", label: "Communication" },
    {
      key: "easy_to_work_with",
      label: "Easy to work with",
      description: "From reviews by your team. Counts once two different people have reviewed.",
    },
  ],
  truck_health: [
    { key: "repairs", label: "Repairs" },
    { key: "maintenance", label: "Maintenance on time" },
    { key: "faults", label: "Fault codes" },
    { key: "pti", label: "Pre-trip inspection results" },
    { key: "defect_risk", label: "Defect risk" },
    { key: "mpg", label: "Fuel economy (MPG)" },
  ],
  unit: [
    { key: "safety", label: "Driver safety score" },
    { key: "truck_health", label: "Truck health score" },
    { key: "behavioral", label: "Behavioral score" },
  ],
};

const sourceKeys = (kind: OperatingScoreKind): string[] =>
  Object.keys(DEFAULT_OPERATING_WEIGHTS[kind]);

/** Sources kept in the form and sent, but never shown (`behavioral.hos`). */
export const hiddenSourceKeys = (kind: OperatingScoreKind): string[] => {
  const shown = new Set(OPERATING_WEIGHT_ROWS[kind].map((row) => row.key));
  return sourceKeys(kind).filter((key) => !shown.has(key));
};

const weight = () =>
  z
    .number({ error: "Enter a whole number from 0 to 100." })
    .int("Enter a whole number from 0 to 100.")
    .min(0, "Enter a whole number from 0 to 100.")
    .max(100, "Enter a whole number from 0 to 100.");

/** Sum of a group; an empty cell (`NaN`) counts as 0. */
export const sumWeights = (weights: Partial<Record<string, number>> | undefined): number =>
  Object.values(weights ?? {}).reduce<number>(
    (total, value) => total + (typeof value === "number" && Number.isFinite(value) ? value : 0),
    0,
  );

/** The live total message — `null` while the group adds up to 100. */
export const weightsTotalError = (total: number): string | null =>
  total === WEIGHTS_TOTAL ? null : `The weights must add up to ${WEIGHTS_TOTAL} (${total} now).`;

const groupSchema = (kind: OperatingScoreKind) =>
  z
    .object(Object.fromEntries(sourceKeys(kind).map((key) => [key, weight()])))
    .superRefine((group, ctx) => {
      const error = weightsTotalError(sumWeights(group as Record<string, number>));
      if (error) ctx.addIssue({ code: "custom", message: error, path: [] });
    });

/**
 * Which scores drivers see in the Rooler driver app (`driver_app`, handoff "Score
 * settings"). Both are off until the company turns them on.
 */
export const DRIVER_APP_KEYS = ["safety", "behavioral"] as const;
export type DriverAppKey = (typeof DRIVER_APP_KEYS)[number];
export type DriverAppFormValues = Record<DriverAppKey, boolean>;

export const DRIVER_APP_ROWS: readonly { key: DriverAppKey; label: string; description: string }[] =
  [
    {
      key: "safety",
      label: "Safety score",
      description: "Drivers see their driver safety score and what is pulling it down.",
    },
    {
      key: "behavioral",
      label: "Behavioral score",
      description:
        "Drivers see their behavioral score. Single reviews from your team are never shown.",
    },
  ];

export const operatingWeightsFormSchema = z.object({
  behavioral: groupSchema("behavioral"),
  truck_health: groupSchema("truck_health"),
  unit: groupSchema("unit"),
  driver_app: z.object({ safety: z.boolean(), behavioral: z.boolean() }),
});

/** The Operating scores tab's form: each score's weights plus the driver app switches. */
export type OperatingWeightsFormValues = Record<OperatingScoreKind, Record<string, number>> & {
  driver_app: DriverAppFormValues;
};

const numberOr = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

/**
 * The read → the form. The backend returns every source of every score (defaults
 * merged in); a score missing from the read falls back to the defaults, a source
 * missing from a score that is there to 0 (as the backend reads it). The driver
 * app switches are off unless the read has them on.
 */
export const scoreSettingsToFormValues = (
  read: Pick<ScoreSettingsRead, "weights" | "driver_app">,
): OperatingWeightsFormValues => {
  const out = {
    // Off unless the read says on (the backend's default).
    driver_app: Object.fromEntries(
      DRIVER_APP_KEYS.map((key) => [key, read.driver_app?.[key] === true]),
    ) as DriverAppFormValues,
  } as OperatingWeightsFormValues;
  for (const kind of OPERATING_SCORE_KINDS) {
    const stored = read.weights?.[kind];
    out[kind] = Object.fromEntries(
      sourceKeys(kind).map((key) => [
        key,
        stored
          ? numberOr(stored[key], 0)
          : ((DEFAULT_OPERATING_WEIGHTS[kind] as Record<string, number>)[key] ?? 0),
      ]),
    );
  }
  return out;
};

type DirtyFields = Partial<Readonly<FieldNamesMarkedBoolean<OperatingWeightsFormValues>>>;

const hasDirtyLeaf = (node: unknown): boolean => {
  if (node === true) return true;
  if (node && typeof node === "object") return Object.values(node).some(hasDirtyLeaf);
  return false;
};

/**
 * The form → `PUT /scores/settings`: only the scores with a changed weight, each
 * with every one of its sources (the backend replaces a score sent whole, keeps the
 * ones left out, and checks that the sources sent add up to 100), and only the
 * driver app switches that changed (`{driver_app: {safety: true}}`). `null` when
 * nothing changed.
 */
export const formValuesToScoreSettingsUpdate = (
  values: OperatingWeightsFormValues,
  dirtyFields: DirtyFields,
): ScoreSettingsUpdate | null => {
  const weights: ScoreSettingsUpdate["weights"] = {};
  for (const kind of OPERATING_SCORE_KINDS) {
    if (!hasDirtyLeaf(dirtyFields[kind])) continue;
    weights[kind] = Object.fromEntries(sourceKeys(kind).map((key) => [key, values[kind][key]]));
  }
  const driverApp = Object.fromEntries(
    DRIVER_APP_KEYS.filter((key) => dirtyFields.driver_app?.[key] === true).map((key) => [
      key,
      values.driver_app[key],
    ]),
  );
  const body: ScoreSettingsUpdate = {};
  if (Object.keys(weights).length > 0) body.weights = weights;
  if (Object.keys(driverApp).length > 0) body.driver_app = driverApp;
  return Object.keys(body).length > 0 ? body : null;
};
