import { z } from "zod";

import {
  callScheduleFieldsSchema,
  normalizeRunAt,
  refineCallScheduleFields,
  scheduleFieldsToPayload,
} from "@/entities/voice-assistant/model/call-schedule-form-schema";

import type { CallScheduleRead, CallScheduleUpdate } from "./types";

/**
 * Edit = name + cadence + active. Recipients and the call type are set at
 * creation (through the call / batch forms); changing them means a new schedule.
 */
export const scheduleEditFormSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(255),
    is_active: z.boolean().default(true),
    ...callScheduleFieldsSchema.shape,
  })
  .superRefine((v, ctx) => refineCallScheduleFields(v, ctx));

export type ScheduleEditFormValues = z.infer<typeof scheduleEditFormSchema>;

export function scheduleToEditForm(s: CallScheduleRead): ScheduleEditFormValues {
  return {
    name: s.name,
    is_active: s.is_active,
    run_mode: s.schedule_type === "weekly" ? "weekly" : "daily",
    days_of_week: s.days_of_week ?? [],
    run_at: normalizeRunAt(s.run_at),
    timezone: s.timezone ?? "",
    start_date: s.start_date ?? "",
    end_date: s.end_date ?? "",
  };
}

export function scheduleEditFormToUpdate(v: ScheduleEditFormValues): CallScheduleUpdate {
  return { name: v.name.trim(), is_active: v.is_active, ...scheduleFieldsToPayload(v) };
}
