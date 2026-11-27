"use client";

import { VehicleClaimsTab } from "./vehicle-claims-tab";

export type TrailerClaimsTabProps = {
  trailerUuid: string;
};

/** The Claims tab bound to a trailer (Figma 2044:167188). */
export function TrailerClaimsTab({ trailerUuid }: TrailerClaimsTabProps) {
  return <VehicleClaimsTab vehicle="trailer" vehicleUuid={trailerUuid} />;
}
