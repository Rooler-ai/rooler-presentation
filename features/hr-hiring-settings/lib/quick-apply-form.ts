import type { QuickApplyFormRead, QuickApplyFormSave } from "@/shared/api/generated/models";
import {
  QUICK_APPLY_PUBLIC_POSITIONS,
  type QuickApplyPublicPosition,
  type QuickApplySettingsFormValues,
} from "@/shared/schemas";

import { responseOf } from "./server-errors";
import { capitalize } from "@/shared/lib/format";

type Values = QuickApplySettingsFormValues;

/** What each fixed field of the public form is called there (`QuickApplyField.key`). */
export const QUICK_APPLY_FIELD_LABELS: Record<string, string> = {
  first_name: "First name",
  last_name: "Last name",
  phone: "Mobile number",
  email: "Email",
  home_zip: "Home ZIP code",
  position: "The job you want",
  cdl_class: "Your CDL",
  years_driving: "Years driving with a CDL",
  endorsements: "CDL endorsements",
};

/** `home_zip` → "Home zip" for a key the map does not know yet. */
export const quickApplyFieldLabel = (key: string): string => {
  const known = QUICK_APPLY_FIELD_LABELS[key];
  if (known) return known;
  const words = key.replace(/_/g, " ").trim();
  return words ? capitalize(words) : key;
};

const isPublicPosition = (value: string): value is QuickApplyPublicPosition =>
  (QUICK_APPLY_PUBLIC_POSITIONS as readonly string[]).includes(value);

/** Known positions only, once each, in the canonical order the form saves them in. */
export const canonicalPositions = (
  positions: readonly string[] | null | undefined,
): QuickApplyPublicPosition[] => {
  const picked = new Set((positions ?? []).filter(isPublicPosition));
  return QUICK_APPLY_PUBLIC_POSITIONS.filter((position) => picked.has(position));
};

export const quickApplyFormToValues = (read: QuickApplyFormRead): Values => ({
  public_positions: canonicalPositions(read.public_positions),
  recruiter_words: read.recruiter_words ?? "",
  yes_text: read.yes_text ?? "",
  stop_confirmation_text: read.stop_confirmation_text ?? "",
});

const TEXT_KEYS = ["recruiter_words", "yes_text", "stop_confirmation_text"] as const;

/**
 * The save body: only the settings that differ from the loaded form. Positions are
 * compared in canonical order (a stored list in another order, or with a value the
 * page cannot offer, is not a change by itself); texts after trimming. An empty
 * object means there is nothing to send. `ai_screening_call` (automatic AI calls)
 * is never sent from here — HR settings › AI calls saves it on its own.
 */
export const quickApplyFormToSave = (
  values: Values,
  read: QuickApplyFormRead,
): QuickApplyFormSave => {
  const body: QuickApplyFormSave = {};
  const positions = canonicalPositions(values.public_positions);
  const savedPositions = canonicalPositions(read.public_positions);
  if (
    positions.length !== savedPositions.length ||
    positions.some((position, index) => position !== savedPositions[index])
  ) {
    body.public_positions = positions;
  }
  for (const key of TEXT_KEYS) {
    const next = values[key].trim();
    if (next !== (read[key] ?? "").trim()) body[key] = next;
  }
  return body;
};

export type QuickApplyFieldName = keyof Values;

export type QuickApplySaveRefusal = {
  /** The form field the message belongs to; `null` → show it at the top of the section. */
  field: QuickApplyFieldName | null;
  message: string;
};

const QUICK_APPLY_FIELD_NAMES: readonly QuickApplyFieldName[] = [
  "public_positions",
  "recruiter_words",
  "yes_text",
  "stop_confirmation_text",
];

const asFieldName = (field: unknown): QuickApplyFieldName | null =>
  QUICK_APPLY_FIELD_NAMES.find((name) => name === field) ?? null;

/**
 * A refused save: 422 `detail: {message, errors: [{field, message}], warnings}`
 * — `field` is the body key, so each message goes on its input; one with no
 * such field (or a 422 with a plain-string `detail`) goes to the top of the
 * section. Anything else — the FastAPI validation array, other statuses — is
 * `null`: toast it.
 */
export const readQuickApplySaveRefusal = (error: unknown): QuickApplySaveRefusal[] | null => {
  const response = responseOf(error);
  if (response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string") {
    return detail.trim() ? [{ field: null, message: detail.trim() }] : null;
  }
  if (typeof detail !== "object" || detail === null || Array.isArray(detail)) return null;
  const { message, errors } = detail as { message?: unknown; errors?: unknown };
  const refusals: QuickApplySaveRefusal[] = [];
  for (const problem of Array.isArray(errors) ? errors : []) {
    const text = (problem as { message?: unknown } | null)?.message;
    if (typeof text !== "string" || !text.trim()) continue;
    refusals.push({
      field: asFieldName((problem as { field?: unknown }).field),
      message: text.trim(),
    });
  }
  if (refusals.length === 0 && typeof message === "string" && message.trim()) {
    refusals.push({ field: null, message: message.trim() });
  }
  return refusals.length > 0 ? refusals : null;
};
