"use client";

import { VehicleInspectionsTab } from "./vehicle-inspections-tab";

export type TruckInspectionsTabProps = {
  truckUuid: string;
};

/** The Inspections tab bound to a truck. */
export function TruckInspectionsTab({ truckUuid }: TruckInspectionsTabProps) {
  return <VehicleInspectionsTab vehicle="truck" vehicleUuid={truckUuid} />;
}
