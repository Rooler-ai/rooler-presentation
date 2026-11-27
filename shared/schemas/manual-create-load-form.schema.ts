import { z } from "zod";

import { isValidOptionalNonNegativeNumberString } from "@/shared/lib/quantity-rate-input";
import { companyUuidSchema } from "@/shared/tenancy/company-uuid-schema";

import { addWaypointScheduleIssues } from "./waypoint-schedule";

const optionalNonNegativeNumberString = (fieldLabel: string) =>
  z.string().refine((s) => isValidOptionalNonNegativeNumberString(s), {
    message: `Enter a valid ${fieldLabel}`,
  });

export const manualCreateLoadFormSchema = z.object({
  /** The company the load (its trip and stops with it) is created in — `CompanyField`. */
  company_uuid: companyUuidSchema(true),
  load_number: z.string().trim().min(1, "Load number is required"),
  commodity: z.string().optional(),
  special_instructions: z.string().optional(),
  weight: optionalNonNegativeNumberString("weight"),
  rate: optionalNonNegativeNumberString("rate"),
  broker_uuid: z.string().min(1, "Select a broker").guid("Select a broker"),
  primary_driver_uuid: z.string().min(1, "Select a driver").guid("Select a driver"),
  waypoints: z
    .array(
      z.object({
        place_uuid: z.guid("Select a location").nullable(),
        place_label: z.string().optional(),
        type: z.enum(["pickup", "dropoff"]),
        scheduled_start_date: z.string().optional(),
        scheduled_start_time: z.string().optional(),
        scheduled_end_date: z.string().optional(),
        scheduled_end_time: z.string().optional(),
        special_instructions: z.string().optional(),
        isOpen: z.boolean().optional(),
      }),
    )
    .min(2, "At least 2 waypoints required")
    .refine((waypoints) => waypoints.filter((w) => w.place_uuid).length >= 1, {
      message: "At least one waypoint must have a location selected",
      path: ["waypoints"],
    })
    .superRefine(addWaypointScheduleIssues),
  files: z.array(z.any()).optional(),
});

/** Full form shape derived from Zod schema — single source of truth. */
export type ManualCreateLoadFormValues = z.infer<typeof manualCreateLoadFormSchema>;
