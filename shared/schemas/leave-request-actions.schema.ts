import { z } from "zod";

export const LEAVE_TRUCK_PLAN_VALUES = ["keeps_truck", "drop_at_yard", "truck_reassigned"] as const;
export const SEPARATION_KIND_VALUES = [
  "voluntary",
  "involuntary",
  "contract_ended",
  "other",
] as const;
export const REHIRE_ELIGIBILITY_VALUES = [
  "eligible",
  "eligible_after",
  "not_eligible",
  "review",
] as const;

/** A select that may stay empty: "" or one of the values. */
const optionalChoice = (values: readonly string[], message: string) =>
  z.string().refine((v) => v === "" || values.includes(v), { message });

export const leaveTruckPlanFieldSchema = optionalChoice(
  LEAVE_TRUCK_PLAN_VALUES,
  "Select a truck plan",
);

export const endLeaveFormSchema = z.object({
  returned_on: z.string().trim().min(1, "Return date is required"),
});
export type EndLeaveFormValues = z.infer<typeof endLeaveFormSchema>;

export const editLeaveFormSchema = z
  .object({
    start_date: z.string().trim().min(1, "Start date is required"),
    end_date: z.string().trim().min(1, "Expected return is required"),
    truck_plan: leaveTruckPlanFieldSchema,
    reason: z.string().max(2000, "Keep the reason under 2000 characters"),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "The expected return can't be before the start",
    path: ["end_date"],
  });
export type EditLeaveFormValues = z.infer<typeof editLeaveFormSchema>;

export const convertLeaveFormSchema = z
  .object({
    reason_uuid: z.string().trim().min(1, "Select a reason"),
    reason_note: z.string(),
    /** "" = the default template. */
    template_uuid: z.string(),
    /** "" = the day before the leave (the backend's default). */
    effective_on: z.string(),
    separation_kind: optionalChoice(SEPARATION_KIND_VALUES, "Select a kind"),
    rehire_eligibility: optionalChoice(REHIRE_ELIGIBILITY_VALUES, "Select a re-hire option"),
    eligible_after_on: z.string(),
    last_day_worked: z.string(),
    separation_note: z.string().max(4000, "Keep the note under 4000 characters"),
  })
  .refine(
    (data) => data.rehire_eligibility !== "eligible_after" || Boolean(data.eligible_after_on),
    { message: "Say from when the driver can be re-hired", path: ["eligible_after_on"] },
  )
  // ISO dates compare as text. A blank last working day is the backend's default to check.
  .refine(
    (data) =>
      !data.last_day_worked || !data.effective_on || data.last_day_worked <= data.effective_on,
    {
      message: "The last day worked can't be after the last working day",
      path: ["last_day_worked"],
    },
  );
export type ConvertLeaveFormValues = z.infer<typeof convertLeaveFormSchema>;

export const leaveSettingsFormSchema = z.object({
  leave_review_days: z
    .number({ message: "Enter a number of days" })
    .int("Enter a whole number of days")
    .min(1, "At least 1 day")
    .max(365, "At most 365 days"),
});
export type LeaveSettingsFormValues = z.infer<typeof leaveSettingsFormSchema>;
