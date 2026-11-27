"use client";

import { VehicleClaimsTab } from "./vehicle-claims-tab";

export type TruckClaimsTabProps = {
  truckUuid: string;
};

/** The Claims tab bound to a truck. */
export function TruckClaimsTab({ truckUuid }: TruckClaimsTabProps) {
  return <VehicleClaimsTab vehicle="truck" vehicleUuid={truckUuid} />;
}
