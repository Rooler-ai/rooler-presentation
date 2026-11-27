"use client";

import { VehicleInspectionsTab } from "./vehicle-inspections-tab";

export type TrailerInspectionsTabProps = {
  trailerUuid: string;
};

/** The Inspections tab bound to a trailer (Figma 2044:166672). */
export function TrailerInspectionsTab({ trailerUuid }: TrailerInspectionsTabProps) {
  return <VehicleInspectionsTab vehicle="trailer" vehicleUuid={trailerUuid} />;
}
