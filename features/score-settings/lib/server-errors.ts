import type { FieldPath, UseFormSetError } from "react-hook-form";

import type { SettingsProblem } from "@/shared/api/generated/models";

import type { HiringScoresValues } from "../model/hiring-scores";
import type { ScorePositionType } from "../model/position-types";

/**
 * Reading a failed `PUT /scores/settings` of the hiring and safety scores (handoff
 * "Score settings"): a `position_types` problem is a 422 in the Hiring pipeline's
 * shape with the field named per position type —
 * `detail: {message, errors: [{field: "position_types.company_driver.hiring_weights",
 * message}], warnings}` — which this maps onto the form of that position type.
 */

/** Where messages with no field on the form land: `errors.root.server`. */
export const SERVER_ROOT_ERROR = "root.server" as const;

export const SAVE_SCORES_FALLBACK = "Could not save the score settings.";
const FIX_FIELDS_MESSAGE = "Fix the highlighted fields before saving.";

/**
 * A backend field path → the form's dotted path for `positionType`:
 * `position_types.company_driver.safety_weights.mvr` → `safety_weights.mvr`,
 * brackets turned into dots. `null` for a field of another position type or one
 * outside `position_types` (it has no field on this form).
 */
export const toHiringScoresPath = (
  field: string,
  positionType: ScorePositionType,
): string | null => {
  const dotted = field.replace(/\[(\d+)\]/g, ".$1").replace(/^\./, "");
  const prefix = `position_types.${positionType}`;
  if (dotted === prefix) return "";
  if (!dotted.startsWith(`${prefix}.`)) return null;
  return dotted.slice(prefix.length + 1);
};

/** Whether `path` names something in the form's values. */
export const isFormPath = (values: unknown, path: string): boolean => {
  if (!path) return false;
  let node: unknown = values;
  for (const part of path.split(".")) {
    if (typeof node !== "object" || node === null) return false;
    if (!Object.prototype.hasOwnProperty.call(node, part)) return false;
    node = (node as Record<string, unknown>)[part];
  }
  return true;
};

export type AppliedServerErrors = {
  /** Form paths that got a message. */
  fields: string[];
  /** Messages with no field on the form — set together on `root.server`. */
  unmatched: string[];
};

/**
 * Puts a 422's `errors: [{field, message}]` on the form of `positionType`: each
 * known path gets its message (the first wins per path), the rest join into one
 * `root.server` error. The first field is focused.
 */
export const applyHiringScoresServerErrors = (
  errors: readonly SettingsProblem[],
  setError: UseFormSetError<HiringScoresValues>,
  values: HiringScoresValues,
  positionType: ScorePositionType,
): AppliedServerErrors => {
  const fields: string[] = [];
  const unmatched: string[] = [];
  for (const problem of errors) {
    const path = toHiringScoresPath(problem.field ?? "", positionType);
    if (path !== null && isFormPath(values, path)) {
      if (fields.includes(path)) continue;
      setError(
        path as FieldPath<HiringScoresValues>,
        { type: "server", message: problem.message },
        { shouldFocus: fields.length === 0 },
      );
      fields.push(path);
    } else if (problem.message) {
      unmatched.push(problem.message);
    }
  }
  if (unmatched.length > 0) {
    setError(SERVER_ROOT_ERROR, { type: "server", message: unmatched.join(" ") });
  }
  return { fields, unmatched };
};

// ── warnings ────────────────────────────────────────────────────────────────────

/** The form paths whose row shows a warning next to the field: the weights and the pass mark. */
const FIELD_WARNING_PATH =
  /^(?:(?:hiring_weights|safety_weights)(?:\.[a-z_]+)?|hiring_pass_mark|psp_fade_after_first_year|inspection_truck_defects|inspection_points_per_violation_point)$/;

export type ScoreWarnings = {
  /** Form path → its message(s), joined. */
  byField: Readonly<Record<string, string>>;
  /** Messages with no field row on the form, unique, in order. */
  general: readonly string[];
};

export const NO_SCORE_WARNINGS: ScoreWarnings = { byField: {}, general: [] };

/** A 422's `warnings` → per-field messages of `positionType`'s form and the rest. */
export const splitHiringScoresWarnings = (
  warnings: readonly SettingsProblem[] | null | undefined,
  values: unknown,
  positionType: ScorePositionType,
): ScoreWarnings => {
  const byField: Record<string, string> = {};
  const general: string[] = [];
  for (const warning of warnings ?? []) {
    const message = warning.message?.trim();
    if (!message) continue;
    const path = toHiringScoresPath(warning.field ?? "", positionType);
    if (path !== null && FIELD_WARNING_PATH.test(path) && isFormPath(values, path)) {
      const current = byField[path];
      if (!current) byField[path] = message;
      else if (!current.includes(message)) byField[path] = `${current} ${message}`;
    } else if (!general.includes(message)) {
      general.push(message);
    }
  }
  return { byField, general };
};

// ── reading a failed Save ───────────────────────────────────────────────────────

export type ScoreSettingsSaveFailure =
  | { kind: "validation"; message: string; errors: SettingsProblem[]; warnings: SettingsProblem[] }
  | { kind: "message"; message: string };

type ResponseLike = { status?: number; data?: unknown };

/** The axios response behind an error (raw axios error, or an app error's `originalError`). */
const responseOf = (error: unknown): ResponseLike | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const direct = (error as { response?: ResponseLike }).response;
  if (direct && typeof direct === "object") return direct;
  const original = (error as { originalError?: unknown }).originalError;
  return original && original !== error ? responseOf(original) : undefined;
};

const problemsOf = (value: unknown): SettingsProblem[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is SettingsProblem =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as SettingsProblem).field === "string" &&
          typeof (item as SettingsProblem).message === "string",
      )
    : [];

/**
 * Classifies a 422 of `PUT /scores/settings`: the structured one (`detail:
 * {message, errors, warnings}` → the fields) or a plain-string `detail` (→ the
 * message above the form). Anything else — a FastAPI body-validation list, another
 * status, no response — is `null`: a toast only.
 */
export const readScoreSettingsSaveFailure = (error: unknown): ScoreSettingsSaveFailure | null => {
  const response = responseOf(error);
  if (response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string") {
    return detail.trim() ? { kind: "message", message: detail } : null;
  }
  if (typeof detail !== "object" || detail === null || Array.isArray(detail)) return null;
  const { message, errors, warnings } = detail as Record<string, unknown>;
  return {
    kind: "validation",
    message: typeof message === "string" && message.trim() ? message : FIX_FIELDS_MESSAGE,
    errors: problemsOf(errors),
    warnings: problemsOf(warnings),
  };
};
