import type { FieldPath, UseFormSetError } from "react-hook-form";

import type { SettingsProblem } from "@/shared/api/generated/models";
import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";

import type { SettingsSaveValidation } from "../model/types";

type Values = HiringPipelineSettingsFormValues;

/** Where messages with no field on the form land: `errors.root.server`. */
export const SERVER_ROOT_ERROR = "root.server" as const;

/** Backend field aliases → the form's names. */
const FIELD_ALIASES: Record<string, string> = {
  consent_email: "consent_email_message",
};

/**
 * A backend field path → the form's dotted path: `steps[3].children[1].on` →
 * `steps.3.children.1.on`, `rules.limits.major.years` as-is. The form's steps
 * array is sent in its own order, so index `i` is the form's `steps.i`.
 */
export const toFormPath = (field: string): string => {
  const dotted = field.replace(/\[(\d+)\]/g, ".$1").replace(/^\./, "");
  const [head, ...rest] = dotted.split(".");
  const name = FIELD_ALIASES[head ?? ""] ?? head ?? "";
  return [name, ...rest].filter((part) => part !== "").join(".");
};

/** Whether `path` names something in the form's values (a key may hold `null`). */
export const isFormPath = (values: unknown, path: string): boolean => {
  if (!path) return false;
  let node: unknown = values;
  for (const part of path.split(".")) {
    if (Array.isArray(node)) {
      const index = Number(part);
      if (!Number.isInteger(index) || index < 0 || index >= node.length) return false;
      node = node[index];
    } else if (typeof node === "object" && node !== null) {
      if (!Object.prototype.hasOwnProperty.call(node, part)) return false;
      node = (node as Record<string, unknown>)[part];
    } else {
      return false;
    }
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
 * Puts a 422's `errors: [{field, message}]` on the form: each known path gets its
 * message (the first wins per path), the rest join into one `root.server` error.
 * The first field is focused.
 */
export const applyServerFieldErrors = (
  errors: readonly SettingsProblem[],
  setError: UseFormSetError<Values>,
  values: Values,
): AppliedServerErrors => {
  const fields: string[] = [];
  const unmatched: string[] = [];
  for (const problem of errors) {
    const path = toFormPath(problem.field ?? "");
    if (isFormPath(values, path)) {
      if (fields.includes(path)) continue;
      setError(
        path as FieldPath<Values>,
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

// ── reading a failed Save ───────────────────────────────────────────────────────

export type SettingsSaveFailure =
  ({ kind: "validation" } & SettingsSaveValidation) | { kind: "conflict"; message: string };

type ResponseLike = { status?: number; data?: unknown };

/** The axios response behind an error (raw axios error, or an app error's `originalError`). */
export const responseOf = (error: unknown): ResponseLike | undefined => {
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

export const STALE_SETTINGS_MESSAGE = "Someone saved these settings after you opened them.";

/**
 * Classifies a Save failure: the structured 422 (`detail: {message, errors,
 * warnings}`) or the 409 stale `base_version`. Anything else → `null` (toast it).
 */
export const readSettingsSaveFailure = (error: unknown): SettingsSaveFailure | null => {
  const response = responseOf(error);
  if (!response) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;

  if (response.status === 409) {
    return {
      kind: "conflict",
      message: typeof detail === "string" && detail.trim() ? detail : STALE_SETTINGS_MESSAGE,
    };
  }

  if (response.status === 422 && typeof detail === "object" && detail !== null) {
    if (Array.isArray(detail)) return null; // FastAPI body validation — a plain toast
    const { message, errors, warnings } = detail as Record<string, unknown>;
    return {
      kind: "validation",
      message:
        typeof message === "string" && message.trim()
          ? message
          : "Fix the highlighted fields before saving.",
      errors: problemsOf(errors),
      warnings: problemsOf(warnings),
    };
  }

  return null;
};
