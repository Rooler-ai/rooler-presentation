import type {
  CompanySummary,
  TrailerRead as ApiTrailer,
  DriverSummaryForTrailer as AssignedDriver,
  TagSummary,
  TruckSummaryForTrailer,
  VehicleOwnershipRead,
} from "@/shared/api/generated/models";

import { isPoolAsset } from "@/shared/lib";
import { capitalize } from "@/shared/lib/format";

export interface TrailerRow {
  id: string;
  /** The company the trailer is CURRENTLY assigned to; `null` = the organization's pool. */
  company: CompanySummary | null;
  /** `company === null`, named once so cells and guards never re-derive it. */
  isInPool: boolean;
  trailerNumber: string;
  year: number;
  make: string;
  model: string;
  vin: string;
  plateNumber: string;
  state: string;
  assignedDrivers: AssignedDriver[];
  status: string;
  lastUpdatedAt: string;
  /** Truck of the primary assigned driver — the "Assigned truck" column. */
  assignedTruck: TruckSummaryForTrailer | null;
  /** Primary driver's name as the backend resolved it (also a filter/sort field). */
  currentDriverName: string | null;
  /** The primary driver's uuid, so the operator cell can link to their page. */
  primaryDriverUuid: string | null;
  ownership: VehicleOwnershipRead | null;
  gatewayStatus: string | null;
  /** Raw `motion_state` — the "Fleet status" column; `null` = no telematics. */
  motionState: string | null;
  /** Seconds in the current motion state — the "Aging" column. */
  motionDuration: number | null;
  currentLocation: string | null;
  /** When the position was reported, for the location cell's "as of" line. */
  positionAt: string | null;
  /** The home parking site's name, `"-"` when none — the "Home Site" column (like trucks). */
  homeSite: string;
  hasRegistrationDoc: boolean;
  registrationExpiresOn: string | null;
  notesCount: number;
  tags: TagSummary[];
  /** Backend-computed compliance strings — `[]` when the trailer is clean. */
  warnings: string[];
}

function formatStatus(status: string): string {
  return status
    .split("_")
    .map((word) => capitalize(word))
    .join(" ");
}

export function mapApiTrailerToRow(trailer: ApiTrailer): TrailerRow {
  const drivers = trailer.assigned_drivers ?? [];
  // `current_driver_name` is the backend's own pick; the uuid has to come from
  // the same seat or the operator cell would link to the wrong driver.
  const primaryDriver = drivers.find((driver) => driver.is_primary) ?? drivers[0] ?? null;

  return {
    id: trailer.uuid,
    company: trailer.company ?? null,
    isInPool: isPoolAsset(trailer),
    trailerNumber: trailer.trailer_number,
    year: trailer.year ?? 0,
    make: trailer.make ?? "",
    model: trailer.model ?? "",
    vin: trailer.vin ?? "",
    plateNumber: trailer.plate_number ?? "",
    state: trailer.state ?? "",
    assignedDrivers: drivers,
    status: formatStatus(trailer.status ?? ""),
    lastUpdatedAt: new Date(trailer.updated_at ?? "").toLocaleString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }),
    assignedTruck: trailer.assigned_truck ?? null,
    currentDriverName: trailer.current_driver_name ?? null,
    primaryDriverUuid: primaryDriver?.uuid ?? null,
    ownership: trailer.ownership ?? null,
    gatewayStatus: trailer.gateway_status ?? null,
    motionState: trailer.motion_state ?? null,
    motionDuration: trailer.motion_duration ?? null,
    currentLocation: trailer.current_location ?? null,
    positionAt: trailer.position_at ?? null,
    homeSite: trailer.home_site?.name ?? "-",
    hasRegistrationDoc: trailer.has_registration_doc ?? false,
    registrationExpiresOn: trailer.registration_expires_on ?? null,
    notesCount: trailer.notes_count ?? 0,
    tags: trailer.tags ?? [],
    warnings: trailer.warnings ?? [],
  };
}
