import { z } from "zod";

import { isE164, toE164 } from "@/shared/schemas";

import type { RecipientType, ResolvedBatchRecipient } from "@/entities/voice-assistant";
// Model-level imports, not the barrel: the barrel re-exports UI (.tsx), which
// this pure schema — and its vitest run — must not pull in.
import { getRecipientKind } from "@/entities/voice-assistant/model/recipient-types";
import {
  platformNumberModeSchema,
  platformNumberModeToPayload,
} from "@/entities/voice-assistant/model/trigger-call-form-schema";
import {
  callScheduleFieldsDefaults,
  callScheduleFieldsSchema,
  refineCallScheduleFields,
  scheduleFieldsToPayload,
  toScheduleTarget,
} from "@/entities/voice-assistant/model/call-schedule-form-schema";
import type { CallScheduleCreate } from "@/shared/api/generated/models";

import type { BatchCallRequest, BatchTarget } from "./types";

/**
 * Batch create — targets come from two places that add up: recipients picked
 * from our own records (driver / user / vendor / broker / contact, phones
 * resolved by `RecipientMultiPicker`) and free-form numbers typed one per
 * line. When the selected assistant has placeholders, the same variable
 * values are applied to every target.
 *
 * Numbers are normalized to E.164 and duplicates are removed client-side —
 * VAPI dials each recipient only once, and we don't want double-charges.
 */

const RECIPIENT_TYPES = ["driver", "user", "vendor", "broker", "contact"] as const;

/** A picked recipient WITH its resolved phone — the picker keeps it current. */
export const batchRecipientSchema = z.object({
  type: z.enum(RECIPIENT_TYPES),
  uuid: z.string().min(1),
  label: z.string().default(""),
  /** E.164 or null (nothing valid on file → skipped, never blocks submit). */
  phone: z.string().nullable().default(null),
});
export type BatchRecipientValue = z.infer<typeof batchRecipientSchema>;

const numericString = z
  .string()
  .refine((v) => !v.trim() || /^\d+$/.test(v.trim()), { message: "Whole number only" })
  .default("");

export const batchCreateFormSchema = z
  .object({
    name: z.string().trim().max(255).default(""),
    assistant_uuid: z.string().min(1, "Select a call type"),
    /** Recipients picked from our records (phones resolved client-side). */
    recipients: z.array(batchRecipientSchema).default([]),
    /** Newline-separated phone numbers typed by hand — optional on top of recipients. */
    targets_text: z.string().default(""),
    /** Same variable values applied to every target. */
    variable_values: z.record(z.string(), z.string()).default({}),
    stagger_seconds: numericString,
    use_platform_number: platformNumberModeSchema.default("auto"),
    /** Required when mode is "off" — pick a specific BYO number to dial from. */
    phone_number_uuid: z.string().default(""),
    /** "Run" block (BAC-371): now, or as a recurring `CallSchedule`. */
    ...callScheduleFieldsSchema.shape,
  })
  .superRefine((v, ctx) => {
    refineCallScheduleFields(v, ctx);
    const parsed = parseTargets(v.targets_text);
    const total = countBatchTargets(v);
    if (total === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["recipients"],
        message: "Pick at least one recipient with a phone, or type a number",
      });
    }
    if (total > 1000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targets_text"],
        message: "Max 1000 targets per batch",
      });
    }
    if (parsed.invalid.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targets_text"],
        message: `Invalid number: ${parsed.invalid[0]}`,
      });
    }
    for (const [k, val] of Object.entries(v.variable_values)) {
      if (!val.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["variable_values", k],
          message: "Required",
        });
      }
    }
    if (v.use_platform_number === "off" && !v.phone_number_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phone_number_uuid"],
        message: "Pick a BYO number when using Custom",
      });
    }
  });

export type BatchCreateFormValues = z.infer<typeof batchCreateFormSchema>;

export function batchCreateDefaults(): BatchCreateFormValues {
  return {
    name: "",
    assistant_uuid: "",
    recipients: [],
    targets_text: "",
    variable_values: {},
    stagger_seconds: "",
    use_platform_number: "auto",
    phone_number_uuid: "",
    ...callScheduleFieldsDefaults(),
  };
}

/**
 * How many calls the form will place. A batch dials only recipients with a
 * phone on file; a schedule keeps every picked record (the number is resolved
 * at run time, and a missing one is reported as a skipped target, not lost).
 */
export function countBatchTargets(
  v: Pick<BatchCreateFormValues, "recipients" | "targets_text" | "run_mode">,
): number {
  return v.run_mode === "now"
    ? collectBatchTargets(v.recipients, v.targets_text).length
    : collectScheduleTargets(v.recipients, v.targets_text).length;
}

export function reconcileBatchVariables(
  current: Record<string, string>,
  variables: readonly string[],
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const k of variables) next[k] = current[k] ?? "";
  return next;
}

export interface ParsedTargets {
  /** Unique E.164 numbers in original order. */
  unique: string[];
  /** Count of duplicate lines removed (post-normalization). */
  duplicates: number;
  /** Raw entries that couldn't be normalized to E.164. */
  invalid: string[];
}

/**
 * Parse the free-form textarea into `{ unique, duplicates, invalid }`.
 * Normalizes each entry to E.164; drops empties; dedupes by the E.164 form so
 * the backend never sees the same number twice.
 */
export function parseTargets(text: string): ParsedTargets {
  const seen = new Set<string>();
  const unique: string[] = [];
  const invalid: string[] = [];
  let duplicates = 0;
  for (const raw of text.split(/[\n,;]/)) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const normalized = toE164(trimmed);
    if (!normalized || !isE164(normalized)) {
      invalid.push(trimmed);
      continue;
    }
    if (seen.has(normalized)) {
      duplicates += 1;
      continue;
    }
    seen.add(normalized);
    unique.push(normalized);
  }
  return { unique, duplicates, invalid };
}

/** Picker output → the form's stored shape (label + phone travel with the row). */
export function toBatchRecipientValues(resolved: ResolvedBatchRecipient[]): BatchRecipientValue[] {
  return resolved.map(({ type, uuid, label, phone }) => ({ type, uuid, label, phone }));
}

export interface BatchTargetDraft {
  to_number: string;
  /** Set for a picked recipient; a typed number has no owner. */
  owner_type?: BatchTarget["owner_type"];
  owner_uuid?: string;
}

/**
 * The dial list: picked recipients that have a phone, then typed numbers —
 * deduped by E.164 across BOTH sources (a driver picked AND typed is one call;
 * the picked row wins so the call keeps its owner).
 */
export function collectBatchTargets(
  recipients: readonly BatchRecipientValue[],
  targetsText: string,
): BatchTargetDraft[] {
  const seen = new Set<string>();
  const out: BatchTargetDraft[] = [];
  for (const r of recipients) {
    if (!r.phone || seen.has(r.phone)) continue;
    seen.add(r.phone);
    out.push({
      to_number: r.phone,
      owner_type: getRecipientKind(r.type as RecipientType).ownerType,
      owner_uuid: r.uuid,
    });
  }
  for (const to_number of parseTargets(targetsText).unique) {
    if (seen.has(to_number)) continue;
    seen.add(to_number);
    out.push({ to_number });
  }
  return out;
}

/**
 * Schedule targets: every picked record as a reference (no phone stored),
 * then typed numbers — deduped by uuid / E.164 respectively.
 */
export function collectScheduleTargets(
  recipients: readonly BatchRecipientValue[],
  targetsText: string,
): CallScheduleCreate["targets"] {
  const seenUuid = new Set<string>();
  const out: CallScheduleCreate["targets"] = [];
  for (const r of recipients) {
    if (seenUuid.has(r.uuid)) continue;
    seenUuid.add(r.uuid);
    out.push(
      toScheduleTarget({
        owner_type: getRecipientKind(r.type as RecipientType).ownerType,
        owner_uuid: r.uuid,
      }),
    );
  }
  for (const to_number of parseTargets(targetsText).unique) {
    out.push(toScheduleTarget({ to_number }));
  }
  return out;
}

export function batchFormToScheduleRequest(
  v: BatchCreateFormValues,
  assistantName?: string | null,
): CallScheduleCreate {
  const sharedVars = Object.fromEntries(
    Object.entries(v.variable_values).map(([k, val]) => [k, val.trim()]),
  );
  return {
    name: v.name.trim() || `${assistantName ?? "Batch"} · recurring`,
    assistant_uuid: v.assistant_uuid,
    targets: collectScheduleTargets(v.recipients, v.targets_text),
    variable_values: Object.keys(sharedVars).length ? sharedVars : undefined,
    ...scheduleFieldsToPayload(v),
    is_active: true,
    use_platform_number: platformNumberModeToPayload(v.use_platform_number),
    phone_number_uuid: v.phone_number_uuid || null,
    stagger_seconds: v.stagger_seconds.trim() ? Number(v.stagger_seconds) : null,
  };
}

export function batchFormToRequest(v: BatchCreateFormValues): BatchCallRequest {
  const sharedVars = Object.fromEntries(
    Object.entries(v.variable_values).map(([k, val]) => [k, val.trim()]),
  );
  // Each picked target travels with its owner (BAC-370 §3): the swarm copies
  // `owner_type` / `owner_uuid` onto every call it creates, so batch calls
  // show "who" exactly like single ones.
  const targets: BatchTarget[] = collectBatchTargets(v.recipients, v.targets_text).map(
    ({ to_number, owner_type, owner_uuid }) => ({
      to_number,
      owner_type: owner_type ?? null,
      owner_uuid: owner_uuid ?? null,
      variable_values: Object.keys(sharedVars).length ? sharedVars : undefined,
    }),
  );
  return {
    assistant_uuid: v.assistant_uuid,
    targets,
    name: v.name.trim() || null,
    use_platform_number: platformNumberModeToPayload(v.use_platform_number),
    phone_number_uuid: v.phone_number_uuid || null,
    stagger_seconds: v.stagger_seconds.trim() ? Number(v.stagger_seconds) : null,
  };
}
