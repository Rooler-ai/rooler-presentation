import { z } from "zod";

import { LeaveRequestStatus, LeaveType } from "@/shared/api/generated/models";

import { leaveTruckPlanFieldSchema } from "./leave-request-actions.schema";

/** Empty allowed; backend treats absent fields as null. */
const optionalText = z.string();

const leaveTypeSchema = z
  .string()
  .refine((v) => (Object.values(LeaveType) as string[]).includes(v), {
    message: "Select a leave type",
  });

const statusSchema = z
  .string()
  .refine(
    (v) => v === "" || v === LeaveRequestStatus.pending || v === LeaveRequestStatus.approved,
    { message: "Invalid status" },
  );

export const createLeaveRequestFormSchema = z
  .object({
    driver_uuid: z.string().trim().min(1, "Driver is required"),
    leave_type: leaveTypeSchema,
    start_date: z.string().trim().min(1, "Start date is required"),
    end_date: z.string().trim().min(1, "End date is required"),
    reason: optionalText,
    /** "" = default to pending on the backend; "approved" logs an already-decided leave. */
    status: statusSchema,
    /** "" = not decided yet. */
    truck_plan: leaveTruckPlanFieldSchema,
  })
  .refine((data) => !data.end_date || !data.start_date || data.end_date >= data.start_date, {
    message: "End date can't be before start date",
    path: ["end_date"],
  });

export type CreateLeaveRequestFormValues = z.infer<typeof createLeaveRequestFormSchema>;
