import { z } from "zod";

import type { PTIScheduleCreate, PTIScheduleRead, PTIScheduleUpdate } from "./types";

export const ptiScheduleSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(255),
    instructions: z.string().trim().max(2000).optional().default(""),
    template_uuid: z.string().min(1, "Template is required"),
    schedule_type: z.enum(["one_time", "recurring"]),
    scheduled_date: z.string().optional().default(""),
    start_date: z.string().optional().default(""),
    end_date: z.string().optional().default(""),
    days_of_week: z.array(z.number().int().min(0).max(6)).default([]),
    remind_at: z.string().optional().default(""),
    target_all_drivers: z.boolean(),
    driver_uuids: z.array(z.string()).default([]),
  })
  .superRefine((d, ctx) => {
    if (d.schedule_type === "one_time" && !d.scheduled_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Pick a date",
        path: ["scheduled_date"],
      });
    }
    if (d.schedule_type === "recurring" && !d.start_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Start date is required",
        path: ["start_date"],
      });
    }
    if (
      d.schedule_type === "recurring" &&
      d.end_date &&
      d.start_date &&
      d.end_date < d.start_date
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End date must be after start date",
        path: ["end_date"],
      });
    }
    if (!d.target_all_drivers && d.driver_uuids.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select at least one driver",
        path: ["driver_uuids"],
      });
    }
  });

export type PtiScheduleFormValues = z.infer<typeof ptiScheduleSchema>;

const HHMM = /^\d{2}:\d{2}$/;

/** Normalize a time input value (HH:MM) into the API's HH:MM:SS, or null when empty. */
function toApiTime(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  return HHMM.test(v) ? `${v}:00` : v;
}

export function scheduleToForm(schedule: PTIScheduleRead): PtiScheduleFormValues {
  return {
    name: schedule.name,
    instructions: schedule.instructions ?? "",
    template_uuid: schedule.template_uuid ?? "",
    schedule_type: schedule.schedule_type,
    scheduled_date: schedule.scheduled_date ?? "",
    start_date: schedule.start_date ?? "",
    end_date: schedule.end_date ?? "",
    days_of_week: schedule.days_of_week ?? [],
    remind_at: (schedule.remind_at ?? "").slice(0, 5),
    target_all_drivers: schedule.target_all_drivers,
    driver_uuids: (schedule.drivers ?? []).map((d) => d.uuid),
  };
}

export function formToCreate(values: PtiScheduleFormValues): PTIScheduleCreate {
  const isOneTime = values.schedule_type === "one_time";
  return {
    name: values.name.trim(),
    instructions: values.instructions.trim() || null,
    template_uuid: values.template_uuid,
    schedule_type: values.schedule_type,
    scheduled_date: isOneTime ? values.scheduled_date || null : null,
    start_date: isOneTime ? null : values.start_date || null,
    end_date: isOneTime ? null : values.end_date || null,
    days_of_week: isOneTime ? null : values.days_of_week,
    remind_at: toApiTime(values.remind_at),
    target_all_drivers: values.target_all_drivers,
    driver_uuids: values.target_all_drivers ? [] : values.driver_uuids,
  };
}

export function formToUpdate(values: PtiScheduleFormValues): PTIScheduleUpdate {
  const isOneTime = values.schedule_type === "one_time";
  return {
    name: values.name.trim(),
    instructions: values.instructions.trim() || null,
    template_uuid: values.template_uuid,
    scheduled_date: isOneTime ? values.scheduled_date || null : null,
    start_date: isOneTime ? null : values.start_date || null,
    end_date: isOneTime ? null : values.end_date || null,
    days_of_week: isOneTime ? null : values.days_of_week,
    remind_at: toApiTime(values.remind_at),
    target_all_drivers: values.target_all_drivers,
    driver_uuids: values.target_all_drivers ? [] : values.driver_uuids,
  };
}

/**
 * The checklist a new schedule starts with: the company's default, when it is
 * active (an inactive one can't be scheduled). `null` without a company — under
 * several companies the picked template decides the company, not the reverse.
 */
export function defaultTemplateUuid(
  templates: readonly {
    uuid: string;
    is_active: boolean;
    is_default?: boolean;
    company: { uuid: string };
  }[],
  companyUuid: string | null,
): string | null {
  if (!companyUuid) return null;
  const found = templates.find(
    (t) => t.is_default === true && t.is_active && t.company.uuid === companyUuid,
  );
  return found?.uuid ?? null;
}
