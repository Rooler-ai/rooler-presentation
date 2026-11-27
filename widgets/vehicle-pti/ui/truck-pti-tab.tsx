"use client";

import { VehiclePtiTab } from "./vehicle-pti-tab";

export type TruckPtiTabProps = {
  truckUuid: string;
};

/** The PTI tab bound to a truck. */
export function TruckPtiTab({ truckUuid }: TruckPtiTabProps) {
  return <VehiclePtiTab vehicle="truck" vehicleUuid={truckUuid} />;
}
