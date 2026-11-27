"use client";

import { VehiclePtiTab } from "./vehicle-pti-tab";

export type TrailerPtiTabProps = {
  trailerUuid: string;
};

/** The PTI tab bound to a trailer (Figma 2044:166414). */
export function TrailerPtiTab({ trailerUuid }: TrailerPtiTabProps) {
  return <VehiclePtiTab vehicle="trailer" vehicleUuid={trailerUuid} />;
}
