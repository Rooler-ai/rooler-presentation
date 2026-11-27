import { z } from "zod";

/**
 * Step 1 of the split-trip wizard: which leg breaks (the clicked stop is the
 * last one the current driver serves in full), where the freight is dropped
 * (the split point becomes a drop for the old trip and a pickup for the new
 * one), when, and how the old trip's gross is set.
 */
export const splitTripPointSchema = z
  .object({
    boundary_waypoint_uuid: z.string().min(1, "Click the stop to split after"),
    place_uuid: z.string().min(1, "Select the split location"),
    split_date: z.string().min(1, "Required"),
    split_time: z.string().min(1, "Required"),
    appointment: z.boolean(),
    /** Leave the old trip's gross to the backend's mileage-based recompute. */
    auto_gross: z.boolean(),
    driver_gross: z.string(),
  })
  .refine(
    (values) => {
      if (values.auto_gross) return true;
      const gross = Number(values.driver_gross);
      return values.driver_gross.trim() !== "" && Number.isFinite(gross) && gross >= 0;
    },
    {
      path: ["driver_gross"],
      message: "Enter a gross of 0 or more, or keep Auto calculate on",
    },
  );

export type SplitTripPointValues = z.infer<typeof splitTripPointSchema>;

/** Step 2: who continues the load + the API-required final status. */
export const splitTripCrewSchema = z.object({
  current_trip_final_status: z.enum(["completed", "cancelled"]),
  driver_uuid: z.string().nullable(),
  secondary_driver_uuid: z.string().nullable(),
  truck_uuid: z.string().nullable(),
  trailer_uuid: z.string().nullable(),
});

export type SplitTripCrewValues = z.infer<typeof splitTripCrewSchema>;
