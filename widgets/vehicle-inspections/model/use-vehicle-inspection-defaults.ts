"use client";

import { useMemo } from "react";

import { useDriverDetailQuery } from "@/features/drivers";
import { useTrailerDetailQuery } from "@/features/trailers";
import { useTruckDetailQuery } from "@/features/trucks";
import type { CreateInspectionFormValues } from "@/shared/schemas";
import type { InspectionLockedField } from "@/features/inspection";

export type VehicleInspectionDefaults = {
  /** Seed values for the Create form, over the dialog's own blanks. */
  createDefaults: Partial<CreateInspectionFormValues>;
  /** The host's own unit — prefilled and not changeable from its page. */
  lockedFields: ReadonlyArray<InspectionLockedField>;
  /**
   * The vehicle's company — the inspection is filed there (a unit is only
   * inspectable under its own company); `null` for a pool unit.
   */
  companyUuid: string | null;
};

/**
 * What a Create inspection opened from a vehicle's own Inspections tab starts
 * with: the vehicle itself (pinned — filing an inspection for another truck
 * from this truck's page is never the intent), plus the crew and the other unit
 * currently coupled to it, all editable.
 *
 * Where each value comes from:
 * - drivers — the vehicle record's `assigned_drivers`, primary first, so the
 *   first/second seats match how the assignment reads elsewhere;
 * - the other unit — the primary driver's `current_truck` / `current_trailer`.
 *   Neither vehicle record links to the other; the driver is what couples them.
 *
 * All three reads are the queries the detail page already holds, so on the page
 * this costs a driver fetch at most.
 */
export function useVehicleInspectionDefaults(
  vehicle: "truck" | "trailer",
  vehicleUuid: string,
): VehicleInspectionDefaults {
  const isTruck = vehicle === "truck";

  const { data: truck } = useTruckDetailQuery(isTruck ? vehicleUuid : null);
  const { data: trailer } = useTrailerDetailQuery(isTruck ? null : vehicleUuid);

  const assignedDrivers = (isTruck ? truck?.assigned_drivers : trailer?.assigned_drivers) ?? [];
  const firstDriver = assignedDrivers.find((driver) => driver.is_primary) ?? assignedDrivers[0];
  const secondDriver = assignedDrivers.find((driver) => driver.uuid !== firstDriver?.uuid);

  const { data: driver } = useDriverDetailQuery(firstDriver?.uuid ?? null);
  const counterpartUuid = isTruck ? driver?.current_trailer?.uuid : driver?.current_truck?.uuid;

  const companyUuid = (isTruck ? truck?.company?.uuid : trailer?.company?.uuid) ?? null;
  const firstDriverUuid = firstDriver?.uuid;
  const secondDriverUuid = secondDriver?.uuid;

  return useMemo(
    () => ({
      createDefaults: {
        // `truck_uuid` is required by the schema, so it falls back to the empty
        // string the pickers write when cleared; the optional refs take null.
        truck_uuid: (isTruck ? vehicleUuid : counterpartUuid) ?? "",
        trailer_uuid: (isTruck ? counterpartUuid : vehicleUuid) ?? null,
        first_driver_uuid: firstDriverUuid ?? "",
        second_driver_uuid: secondDriverUuid ?? null,
      },
      lockedFields: [isTruck ? "truck_uuid" : "trailer_uuid"] as const,
      companyUuid,
    }),
    [isTruck, vehicleUuid, counterpartUuid, firstDriverUuid, secondDriverUuid, companyUuid],
  );
}
