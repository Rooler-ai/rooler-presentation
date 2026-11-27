import type { TeamSummary } from "@/entities/team";
import type {
  CompanySummary,
  ContractType,
  DriverRead as ApiDriver,
  DriverQualificationRead,
  Gender,
  MaritalStatus,
  OnboardingRosterRow,
  TagSummary,
  TrackingSource,
} from "@/shared/api/generated/models";
import { formatCoDriverName, formatDriverUserName, getCoDriverDriverUuid } from "../lib/co-driver";
import { isPoolAsset } from "@/shared/lib";
import { capitalize } from "@/shared/lib/format";

/**
 * UI-facing row shape for the drivers table.
 * Mapped from the API `Driver` DTO via `mapApiDriverToRow`.
 *
 * This mirrors `DriverRead` field-for-field, so a column can be added without
 * touching the mapper. What it deliberately leaves out:
 *
 * - `full_name` — the row's name comes from `user` via `formatDriverUserName`,
 *   which is what every other driver surface prints.
 * - `has_active_contract` — `employment_status` IS its derivation ("inactive
 *   if none"); a second column would say the same thing twice.
 * - `has_compliance_record` — it is why the two expiry cells are empty, and
 *   they already say "No CDL" / "No medical card" in that case.
 * - `show_trip_rates` / `show_loaded_miles` / `show_empty_miles` /
 *   `attach_rc_on_dispatch` — driver-app display preferences, edited on the
 *   driver's Contract card. Four boolean columns never help scan a roster.
 * - `meta` — an opaque backend blob with no agreed rendering.
 */
export interface DriverRow {
  /**
   * The driver's uuid — or, for an onboarding hiring case the qualification
   * list mixes in (`row_kind: "hiring_case"`), `hiring_case:<uuid>` so it can
   * never be mistaken for a driver (selection, export).
   */
  id: string;
  /** The CURRENT employer; `null` = the organization's unassigned pool. */
  company: CompanySummary | null;
  /** `company === null`, named once so cells and guards never re-derive it. */
  isInPool: boolean;
  /** `hiring_case`: no driver record yet — the row opens the case's Pipeline tab. */
  rowKind: "driver" | "hiring_case";
  /** Set on `hiring_case` rows only. */
  hiringCaseUuid: string | null;
  /** `GET /drivers?include=qualification` only; null otherwise. */
  qualification: DriverQualificationRead | null;
  fullName: string;
  email: string;
  phone: string;
  secondaryPhone: string;
  dateOfBirth: string | null;
  coDriverName: string;
  coDriverId: string | null;
  /** This driver's own team-pay split, not the co-driver's (see `driver-info-cards`). */
  paymentAllocation: number | null;
  truckNumber: string;
  truckId: string | null;
  trailerNumber: string;
  trailerId: string | null;
  loadNumber: string;
  dispatcherName: string;
  /** Set instead of `dispatcherName` when a team manages the driver. */
  managingTeam: TeamSummary | null;
  /** For the dispatcher link in the cell; empty when the driver has none. */
  dispatcherId: string;
  employmentStatus: string;
  driverStatus: string;
  contractType: ContractType | null;
  rating: number;
  isPrimary: boolean;
  localDriver: boolean;
  trackingSource: TrackingSource;
  gender: Gender | null;
  maritalStatus: MaritalStatus | null;
  homeCity: string;
  homeState: string;
  /** Street lines only — the board's Home street column (Home is `City, ST`). */
  homeStreet: string;
  fullHomeAddress: string;
  licenseExpiresOn: string | null;
  medCardExpiresOn: string | null;
  warnings: string[];
  tags: TagSummary[];
  createdAt: string;
  updatedAt: string;
}

export function mapApiDriverToRow(driver: ApiDriver): DriverRow {
  return {
    id: driver.uuid,
    company: driver.company ?? null,
    isInPool: isPoolAsset(driver),
    rowKind: "driver",
    hiringCaseUuid: null,
    qualification: driver.qualification ?? null,
    fullName: formatDriverUserName(driver.user) || "Driver",
    email: driver.user.email ?? "",
    phone: driver.user.phone ?? "",
    secondaryPhone: driver.user.secondary_phone ?? "",
    dateOfBirth: driver.user.date_of_birth ?? null,
    coDriverName: formatCoDriverName(driver),
    coDriverId: getCoDriverDriverUuid(driver),
    paymentAllocation: driver.payment_allocation ?? null,
    truckNumber: driver.current_truck?.truck_number ?? "",
    truckId: driver.current_truck?.uuid ?? null,
    trailerNumber: driver.current_trailer?.trailer_number ?? "",
    trailerId: driver.current_trailer?.uuid ?? null,
    loadNumber: driver.current_load?.load_number ?? "",
    dispatcherName: driver.current_dispatcher?.name ?? "",
    managingTeam: driver.managing_team ?? null,
    // A dispatcher is a member now (D16): this uuid IS the user's uuid — the id
    // `current_dispatcher_uuid` takes on a PATCH and the dispatcher page is
    // addressed by. No dispatcher-record uuid exists any more.
    dispatcherId: driver.current_dispatcher?.uuid ?? "",
    employmentStatus: capitalize(driver.employment_status),
    driverStatus: driver.driver_status,
    contractType: driver.driver_contract_type ?? null,
    rating: driver.rating ?? 0,
    isPrimary: driver.is_primary,
    localDriver: driver.local_driver ?? false,
    trackingSource: driver.tracking_source ?? "auto",
    gender: driver.gender ?? null,
    maritalStatus: driver.marital_status ?? null,
    homeCity: driver.home_city ?? "",
    homeState: driver.home_state ?? "",
    homeStreet: [driver.home_address_line1, driver.home_address_line2]
      .filter(Boolean)
      .join(", ")
      .trim(),
    fullHomeAddress: driver.full_home_address ?? "",
    licenseExpiresOn: driver.license_expires_on ?? null,
    medCardExpiresOn: driver.med_card_expires_on ?? null,
    warnings: driver.warnings ?? [],
    tags: driver.tags ?? [],
    createdAt: driver.created_at,
    updatedAt: driver.updated_at,
  };
}

/** Prefix of a hiring-case row's `id` — see `DriverRow.id`. */
export const HIRING_CASE_ROW_PREFIX = "hiring_case:";

/** A row id that is a driver's uuid (not an onboarding hiring case). */
export const isDriverRowId = (id: string): boolean => !id.startsWith(HIRING_CASE_ROW_PREFIX);

/**
 * An onboarding hiring case on the qualification list: name, qualification and
 * nothing else — every driver-only column reads empty.
 */
export function mapOnboardingRosterRowToRow(row: OnboardingRosterRow): DriverRow {
  return {
    id: `${HIRING_CASE_ROW_PREFIX}${row.hiring_case_uuid}`,
    rowKind: "hiring_case",
    hiringCaseUuid: row.hiring_case_uuid,
    // A hiring case is not a driver yet: no employer, not in the pool either.
    company: null,
    isInPool: false,
    qualification: row.qualification ?? null,
    fullName: row.full_name || "Candidate",
    email: "",
    phone: "",
    secondaryPhone: "",
    dateOfBirth: null,
    coDriverName: "",
    coDriverId: null,
    paymentAllocation: null,
    truckNumber: "",
    truckId: null,
    trailerNumber: "",
    trailerId: null,
    loadNumber: "",
    dispatcherName: "",
    managingTeam: null,
    dispatcherId: "",
    employmentStatus: "",
    driverStatus: "",
    contractType: null,
    rating: 0,
    isPrimary: false,
    localDriver: false,
    trackingSource: "auto",
    gender: null,
    maritalStatus: null,
    homeCity: "",
    homeState: "",
    homeStreet: "",
    fullHomeAddress: "",
    licenseExpiresOn: null,
    medCardExpiresOn: null,
    warnings: [],
    tags: [],
    createdAt: "",
    updatedAt: "",
  };
}

/** One `GET /drivers` item, either shape, as a table row. */
export const mapDriversListItemToRow = (item: ApiDriver | OnboardingRosterRow): DriverRow =>
  item.row_kind === "hiring_case"
    ? mapOnboardingRosterRowToRow(item as OnboardingRosterRow)
    : mapApiDriverToRow(item as ApiDriver);
