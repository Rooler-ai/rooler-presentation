import type {
  CompanySummary,
  TruckRead as ApiTruck,
  DriverSummaryForTruck as AssignedDriver,
} from "@/shared/api/generated/models";

import { formatTruckOdometer, truckOdometerSourceLabel } from "../lib/odometer";
import { isPoolAsset } from "@/shared/lib";
import { capitalize } from "@/shared/lib/format";

export interface TruckRow {
  id: string;
  /** The company the truck is CURRENTLY assigned to; `null` = the organization's pool. */
  company: CompanySummary | null;
  /** `company === null`, named once so cells and guards never re-derive it. */
  isInPool: boolean;
  truckNumber: string;
  make: string;
  model: string;
  year: number;
  vin: string;
  color: string;
  plateNumber: string;
  state: string;
  assignedDrivers: AssignedDriver[];
  currentLocation: string;
  /** The company parking site the truck calls home — `-` when none. */
  homeSite: string;
  gatewayStatus: string;
  /** Raw `motion_state` — `MotionStateBadge` does the title-casing. */
  motionState: string | null;
  motionDuration: string;
  status: string;
  /** Best-known mileage, formatted — see `formatTruckOdometer`. */
  odometer: string;
  /** "Live" | "Manual" | "" — where that reading came from. */
  odometerSource: string;
  lastUpdatedAt: string;
}

function formatMotionDuration(minutes: number | null): string {
  if (!minutes) return "-";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

function formatStatus(status: string): string {
  return status
    .split("_")
    .map((word) => capitalize(word))
    .join(" ");
}

export function mapApiTruckToRow(truck: ApiTruck): TruckRow {
  return {
    id: truck.uuid,
    company: truck.company ?? null,
    isInPool: isPoolAsset(truck),
    truckNumber: truck.truck_number,
    make: truck.make ?? "",
    model: truck.model ?? "",
    year: truck.year ?? 0,
    vin: truck.vin ?? "",
    color: truck.color ?? "-",
    plateNumber: truck.plate_number ?? "-",
    state: truck.state ?? "-",
    assignedDrivers: truck.assigned_drivers ?? [],
    currentLocation: truck.current_location ?? "-",
    homeSite: truck.home_site?.name ?? "-",
    gatewayStatus: truck.gateway_status ?? "",
    motionState: truck.motion_state ?? null,
    motionDuration: formatMotionDuration(truck.motion_duration ?? null),
    status: formatStatus(truck.status ?? ""),
    // `current_odometer`, never the raw `odometer`: the latter is the
    // hand-entered figure and goes stale the moment a truck has an ELD.
    odometer: formatTruckOdometer(truck.current_odometer),
    odometerSource: truckOdometerSourceLabel(truck.current_odometer_source),
    lastUpdatedAt: new Date(truck.updated_at ?? "").toLocaleString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }),
  };
}
