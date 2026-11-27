import { z } from "zod";

import type {
  CompleteOffboarding,
  OffboardingProcessRead,
  OffboardingProcessUpdate,
  OffboardingReasonRead,
} from "./types";

export const SEPARATION_KIND_OPTIONS = [
  { value: "voluntary", label: "Voluntary" },
  { value: "involuntary", label: "Involuntary" },
  { value: "contract_ended", label: "Contract ended" },
  { value: "other", label: "Other" },
] as const;

export const REHIRE_ELIGIBILITY_OPTIONS = [
  { value: "eligible", label: "Can be re-hired" },
  { value: "eligible_after", label: "Can be re-hired after a date" },
  { value: "not_eligible", label: "Can't be re-hired" },
  { value: "review", label: "Needs review" },
] as const;

const labelOf = (
  options: readonly { value: string; label: string }[],
  value: string | null | undefined,
): string => options.find((o) => o.value === value)?.label ?? value ?? "—";

export const separationKindLabel = (value: string | null | undefined) =>
  labelOf(SEPARATION_KIND_OPTIONS, value);
export const rehireEligibilityLabel = (value: string | null | undefined) =>
  labelOf(REHIRE_ELIGIBILITY_OPTIONS, value);

const MISSING_DETAIL_LABELS: Record<string, string> = {
  reason: "Reason",
  separation_kind: "Separation kind",
  rehire_eligibility: "Re-hire",
  last_day_worked: "Last day worked",
};

export const missingDetailLabel = (key: string): string => MISSING_DETAIL_LABELS[key] ?? key;

const TASK_KIND_LABELS: Record<string, string> = {
  yard_visit: "Yard visit",
  final_money: "Final money",
  escrow_return: "Escrow return",
};

/** Label for a task's `kind`; null for an ordinary (`general`) task. */
export const taskKindLabel = (kind: string | null | undefined): string | null =>
  kind ? (TASK_KIND_LABELS[kind] ?? null) : null;

/** The form's text fields; `""` means not filled in. */
export interface SeparationDetailValues {
  effective_on: string;
  reason_uuid: string;
  reason_note: string;
  separation_kind: string;
  rehire_eligibility: string;
  eligible_after_on: string;
  last_day_worked: string;
  separation_note: string;
}

export const emptySeparationDetails: SeparationDetailValues = {
  effective_on: "",
  reason_uuid: "",
  reason_note: "",
  separation_kind: "",
  rehire_eligibility: "",
  eligible_after_on: "",
  last_day_worked: "",
  separation_note: "",
};

const detailFields = {
  effective_on: z.string(),
  reason_note: z.string(),
  separation_kind: z.string(),
  rehire_eligibility: z.string(),
  eligible_after_on: z.string(),
  last_day_worked: z.string(),
  separation_note: z.string(),
};

/** The two rules the backend enforces on the details, stated before it has to. */
function refineDetails(
  values: Omit<SeparationDetailValues, "reason_uuid">,
  ctx: z.RefinementCtx,
): void {
  if (values.rehire_eligibility === "eligible_after" && !values.eligible_after_on) {
    ctx.addIssue({
      code: "custom",
      path: ["eligible_after_on"],
      message: "Say from when the driver can be re-hired",
    });
  }
  // ISO dates compare as text. An empty last working day means "today" and is
  // the backend's to check.
  if (
    values.last_day_worked &&
    values.effective_on &&
    values.last_day_worked > values.effective_on
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["last_day_worked"],
      message: "The last day worked can't be after the last working day",
    });
  }
}

/** Editing or completing: every field is optional in this release. */
export const separationDetailsSchema = z
  .object({ ...detailFields, reason_uuid: z.string() })
  .superRefine(refineDetails);

/** Starting: the API requires a reason, the rest stays optional. */
export const startOffboardingSchema = z
  .object({
    ...detailFields,
    reason_uuid: z.string().min(1, "Pick a reason"),
  })
  .superRefine(refineDetails);

type ReasonPreset = Pick<SeparationDetailValues, "separation_kind" | "rehire_eligibility">;

/** What a reason suggests: its kind, and `rehire_eligible` true = eligible, false = review. */
export function reasonPreset(
  reason: Pick<OffboardingReasonRead, "separation_kind" | "rehire_eligible"> | null | undefined,
): ReasonPreset {
  const eligible = reason?.rehire_eligible;
  return {
    separation_kind: reason?.separation_kind ?? "",
    rehire_eligibility: eligible === true ? "eligible" : eligible === false ? "review" : "",
  };
}

/**
 * The kind and re-hire after switching reason. A field follows the reason only
 * while it is empty or still holds what the previous reason suggested, so a
 * choice the person made stays.
 */
export function applyReasonPreset(
  current: ReasonPreset,
  previous: ReasonPreset,
  next: ReasonPreset,
): ReasonPreset {
  const follow = (value: string, before: string, after: string) =>
    !value || value === before ? after : value;
  return {
    separation_kind: follow(
      current.separation_kind,
      previous.separation_kind,
      next.separation_kind,
    ),
    rehire_eligibility: follow(
      current.rehire_eligibility,
      previous.rehire_eligibility,
      next.rehire_eligibility,
    ),
  };
}

/** The form's starting point for a process that already exists. */
export function processToDetailValues(process: OffboardingProcessRead): SeparationDetailValues {
  return {
    effective_on: process.effective_on ?? "",
    reason_uuid: process.reason?.uuid ?? "",
    reason_note: process.reason_note ?? "",
    separation_kind: process.separation_kind ?? "",
    rehire_eligibility: process.rehire_eligibility ?? "",
    eligible_after_on: process.eligible_after_on ?? "",
    last_day_worked: process.last_day_worked ?? "",
    separation_note: process.separation_note ?? "",
  };
}

const DETAIL_KEYS = [
  "separation_kind",
  "rehire_eligibility",
  "eligible_after_on",
  "last_day_worked",
  "separation_note",
] as const;

type DetailKey = (typeof DETAIL_KEYS)[number];

/** Trims the notes; a re-hire date only means something next to `eligible_after`. */
const normalized = (values: SeparationDetailValues): SeparationDetailValues => ({
  ...values,
  reason_note: values.reason_note.trim(),
  separation_note: values.separation_note.trim(),
  eligible_after_on: values.rehire_eligibility === "eligible_after" ? values.eligible_after_on : "",
});

/** Start: only what is filled in goes out. */
export function filledDetails(
  values: SeparationDetailValues,
): Pick<CompleteOffboarding, DetailKey> {
  const clean = normalized(values);
  const body: Partial<Record<DetailKey, string>> = {};
  for (const key of DETAIL_KEYS) {
    if (clean[key]) body[key] = clean[key];
  }
  // The two enums' values come from the option lists above.
  return body as Pick<CompleteOffboarding, DetailKey>;
}

/**
 * Complete's optional body: the filled details plus the reason, and null for
 * what the form started with and the person cleared. The API can't remove a
 * reason (`reason_uuid: null` is ignored), so that one is never sent empty.
 */
export function completeBody(
  values: SeparationDetailValues,
  baseline: SeparationDetailValues,
): CompleteOffboarding {
  const clean = normalized(values);
  const before = normalized(baseline);
  const cleared: Partial<Record<DetailKey, null>> = {};
  for (const key of DETAIL_KEYS) {
    if (!clean[key] && before[key]) cleared[key] = null;
  }
  return {
    ...filledDetails(values),
    ...cleared,
    ...(clean.reason_uuid ? { reason_uuid: clean.reason_uuid } : {}),
    ...(clean.reason_note
      ? { reason_note: clean.reason_note }
      : before.reason_note
        ? { reason_note: null }
        : {}),
  };
}

/** The API ignores `effective_on: null`, so emptying the date can't be saved. */
export function clearsLastWorkingDay(
  values: SeparationDetailValues,
  baseline: SeparationDetailValues,
  canMoveDate: boolean,
): boolean {
  return canMoveDate && !values.effective_on && Boolean(baseline.effective_on);
}

/**
 * PATCH: only what changed; a cleared detail goes as null. `effective_on` moves
 * only while the driver still works (`canMoveDate`), and the reason can be
 * changed but not removed, so neither is ever sent empty.
 */
export function separationPatch(
  values: SeparationDetailValues,
  baseline: SeparationDetailValues,
  canMoveDate: boolean,
): OffboardingProcessUpdate {
  const clean = normalized(values);
  const before = normalized(baseline);
  const patch: Record<string, string | null> = {};
  for (const key of DETAIL_KEYS) {
    if (clean[key] !== before[key]) patch[key] = clean[key] || null;
  }
  if (clean.reason_note !== before.reason_note) patch.reason_note = clean.reason_note || null;
  if (clean.reason_uuid && clean.reason_uuid !== before.reason_uuid) {
    patch.reason_uuid = clean.reason_uuid;
  }
  if (canMoveDate && clean.effective_on && clean.effective_on !== before.effective_on) {
    patch.effective_on = clean.effective_on;
  }
  return patch as OffboardingProcessUpdate;
}

/** The driver still works until the contract ends; a cancelled exit never ends it. */
export const stillWorking = (
  process: Pick<OffboardingProcessRead, "contract_ended_at" | "status">,
): boolean => process.contract_ended_at == null && process.status !== "cancelled";
