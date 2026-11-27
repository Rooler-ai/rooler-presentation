import { z } from "zod";

import type { CallScheduleCreate } from "@/shared/api/generated/models";

import {
  callScheduleFieldsDefaults,
  callScheduleFieldsSchema,
  refineCallScheduleFields,
  scheduleFieldsToPayload,
  toScheduleTarget,
} from "./call-schedule-form-schema";
import type { TriggerCallRequest, VoiceAssistantSummary } from "./types";

/**
 * Trigger-call form. Variable values are keyed by placeholder name and rendered
 * dynamically from the selected assistant's `variables` list.
 */
/**
 * Tri-state for the platform-number toggle. `auto` (null) lets the backend
 * pick; `on` (true) forces the Rooler shared pool; `off` (false) forces a BYO
 * trunk / imported number.
 */
export const platformNumberModeSchema = z.enum(["auto", "on", "off"]);
export type PlatformNumberMode = z.infer<typeof platformNumberModeSchema>;

export function platformNumberModeToPayload(mode: PlatformNumberMode): boolean | null {
  if (mode === "on") return true;
  if (mode === "off") return false;
  return null;
}

export const triggerCallFormSchema = z
  .object({
    assistant_uuid: z.string().min(1, "Select an assistant"),
    to_number: z.string().trim().min(3, "Phone number is required").max(32),
    /** Free-form CSV of placeholder=value entries — the UI splits into inputs. */
    variable_values: z.record(z.string(), z.string()).default({}),
    /** Which number pool dials the call — auto lets the backend decide. */
    use_platform_number: platformNumberModeSchema.default("auto"),
    /** Required when mode is "off" — pick a specific BYO number to dial from. */
    phone_number_uuid: z.string().default(""),
    /** "Run" block (BAC-371): now, or as a recurring one-recipient `CallSchedule`. */
    ...callScheduleFieldsSchema.shape,
  })
  .superRefine((v, ctx) => {
    refineCallScheduleFields(v, ctx);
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

export type TriggerCallFormValues = z.infer<typeof triggerCallFormSchema>;

export function triggerCallDefaults(
  presetAssistantUuid?: string,
  presetVariables?: readonly string[],
): TriggerCallFormValues {
  return {
    assistant_uuid: presetAssistantUuid ?? "",
    to_number: "",
    variable_values: Object.fromEntries((presetVariables ?? []).map((v) => [v, ""])),
    use_platform_number: "auto",
    phone_number_uuid: "",
    ...callScheduleFieldsDefaults(),
  };
}

/** Synchronize the variable_values dict with the selected assistant's placeholders. */
export function reconcileVariableValues(
  current: Record<string, string>,
  variables: readonly string[],
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const k of variables) next[k] = current[k] ?? "";
  return next;
}

/** The closed set the backend accepts on `owner_type` (422 otherwise). */
export type VoiceCallOwnerType = NonNullable<TriggerCallRequest["owner_type"]>;

export interface TriggerCallOwner {
  owner_type: VoiceCallOwnerType;
  /**
   * Numeric owner id. Frontend entities (driver, candidate, vendor, broker,
   * contact) expose only `uuid` — none carry a numeric id in their reads — so
   * in practice we always pass `owner_type` alone. The field stays on the
   * shape in case the backend later gains a UUID-keyed variant or entities
   * grow numeric ids; today the mapper sends `null` for it.
   */
  owner_id?: number;
  /**
   * The owner's uuid — the way to attach a call to any record (issue, driver,
   * candidate, vendor, …): none of them carries a numeric id on the FE. Stored
   * and echoed back on `VoiceCallRead.owner_uuid`, filterable on
   * `GET /voice/calls` (BAC-367).
   */
  owner_uuid?: string;
  /**
   * Free-form context the backend stores on the call (`metadata`). The way to
   * tie a call to a record that has NO numeric id (an issue, a repair shop
   * picked from Google Places): `{ issue_uuid, place_id, shop_name }`,
   * echoed back on `VoiceCallRead.metadata`.
   */
  metadata?: Record<string, unknown>;
}

export function triggerFormToRequest(
  values: TriggerCallFormValues,
  assistant: VoiceAssistantSummary | null,
  owner?: TriggerCallOwner,
): TriggerCallRequest {
  const trimmedVars = Object.fromEntries(
    Object.entries(values.variable_values).map(([k, v]) => [k, v.trim()]),
  );
  return {
    assistant_uuid: assistant?.uuid ?? values.assistant_uuid,
    to_number: values.to_number.trim(),
    use_platform_number: platformNumberModeToPayload(values.use_platform_number),
    phone_number_uuid: values.phone_number_uuid || null,
    variable_values: Object.keys(trimmedVars).length ? trimmedVars : undefined,
    owner_type: owner?.owner_type ?? null,
    owner_id: owner?.owner_id ?? null,
    owner_uuid: owner?.owner_uuid ?? null,
    metadata: owner?.metadata ?? undefined,
  };
}

/**
 * The same form as a recurring schedule with ONE target: the owner record when
 * the call is placed for one (its phone is re-resolved on every run), else the
 * dialled number. Named after the call type and the recipient so the Schedules
 * list reads without opening it.
 */
export function triggerFormToScheduleRequest(
  values: TriggerCallFormValues,
  assistant: VoiceAssistantSummary | null,
  owner: TriggerCallOwner | undefined,
  recipientLabel: string,
): CallScheduleCreate {
  const trimmedVars = Object.fromEntries(
    Object.entries(values.variable_values).map(([k, v]) => [k, v.trim()]),
  );
  return {
    name: `${assistant?.name ?? "Call"} · ${recipientLabel}`,
    assistant_uuid: assistant?.uuid ?? values.assistant_uuid,
    targets: [
      toScheduleTarget({
        owner_type: owner?.owner_type ?? null,
        owner_uuid: owner?.owner_uuid ?? null,
        to_number: values.to_number.trim(),
      }),
    ],
    variable_values: Object.keys(trimmedVars).length ? trimmedVars : undefined,
    ...scheduleFieldsToPayload(values),
    is_active: true,
    use_platform_number: platformNumberModeToPayload(values.use_platform_number),
    phone_number_uuid: values.phone_number_uuid || null,
  };
}
