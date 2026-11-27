/**
 * Pure derivations for the Equipment section (handoff §9). Same rule as the
 * slice's `lib/format`: a value FMCSA / vPIC didn't give renders "—", never 0.
 */
import type {
  CarrierEquipmentResponse,
  CarrierUnit,
  DecodeSummary,
  FleetRow,
  LabelCount,
  UnitCategory,
  UnitInspection,
} from "@/shared/api/generated/models";

import { DASH, formatCount } from "../../lib/format";

type Maybe<T> = T | null | undefined;

const clean = (value: Maybe<string>): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

/**
 * The unit card's title, "FREIGHTLINER — Cascadia (2023)". The make comes from
 * the VIN decode, then `full_make` (FMCSA cuts its own `make` to 10 characters),
 * then the inspector's `make`. Parts that weren't decoded are left out.
 */
export function unitTitle(
  unit: Pick<CarrierUnit, "decoded" | "full_make" | "make" | "unit_type">,
): {
  make: string;
  detail: string | null;
} {
  const make =
    clean(unit.decoded?.make) ?? clean(unit.full_make) ?? clean(unit.make) ?? clean(unit.unit_type);
  const model = clean(unit.decoded?.model);
  const year = unit.decoded?.model_year ?? null;
  const detail = [model, year !== null ? `(${year})` : null].filter(Boolean).join(" ");
  return { make: make ?? "Unknown make", detail: detail || null };
}

export const UNIT_CATEGORY_LABEL: Record<UnitCategory, string> = {
  power_unit: "Power unit",
  trailer: "Trailer",
  other: "Other",
};

/** A plate with its state: "5236816 ME"; either part may be missing. */
export function formatPlate(plate: Maybe<string>, state: Maybe<string>): string {
  const parts = [clean(plate), clean(state)].filter((part): part is string => Boolean(part));
  return parts.length === 0 ? DASH : parts.join(" ");
}

/**
 * The plate shown on the card (`plates[]` is newest first, else the list's
 * `license_plate`) and how many other plates the unit has had ("+2").
 */
export function primaryPlate(
  unit: Pick<CarrierUnit, "plates" | "license_plate" | "license_state">,
): {
  label: string;
  others: number;
} {
  const plates = unit.plates ?? [];
  const newest = plates[0];
  if (newest) {
    return { label: formatPlate(newest.plate, newest.state), others: plates.length - 1 };
  }
  return { label: formatPlate(unit.license_plate, unit.license_state), others: 0 };
}

/** A stable React key: the VIN, else the plate, else the list position. */
export function unitKey(unit: CarrierUnit, index: number): string {
  const vin = clean(unit.vin);
  if (vin) return `vin:${vin}`;
  const plate = clean(unit.license_plate);
  if (plate) return `plate:${plate}:${clean(unit.license_state) ?? ""}:${index}`;
  return `row:${index}`;
}

export type UnitCategoryFilter = UnitCategory | "all";

/** Case-insensitive match over VIN, plates, unit number, make and model. */
export function filterUnits(
  units: readonly CarrierUnit[],
  { search, category }: { search: string; category: UnitCategoryFilter },
): CarrierUnit[] {
  const needle = search.trim().toLowerCase();
  return units.filter((unit) => {
    if (category !== "all" && unit.category !== category) return false;
    if (!needle) return true;
    const haystack = [
      unit.vin,
      unit.license_plate,
      unit.unit_number,
      unit.make,
      unit.full_make,
      unit.unit_type,
      unit.decoded?.make,
      unit.decoded?.model,
      unit.decoded?.model_year?.toString(),
      ...(unit.plates ?? []).map((plate) => plate.plate),
    ];
    return haystack.some((value) => value?.toLowerCase().includes(needle));
  });
}

/**
 * The lower-bound caption (§9): only vehicles that were inspected appear, read
 * from the newest `inspections_scanned` of the `inspections_total` FMCSA publishes.
 */
export function scanCaption(
  data: Pick<
    CarrierEquipmentResponse,
    "inspections_scanned" | "inspections_total" | "scan_complete"
  >,
): string {
  const scanned = formatCount(data.inspections_scanned);
  const total = formatCount(data.inspections_total);
  const base =
    data.inspections_scanned >= data.inspections_total
      ? `Vehicles seen on ${total} inspection${data.inspections_total === 1 ? "" : "s"}`
      : `Vehicles seen on ${scanned} of ${total} inspections`;
  const capped =
    data.scan_complete === false ? " (the newest ones — a very large fleet is capped)" : "";
  return `${base}${capped}. Only inspected vehicles appear, so this is a lower bound of the fleet.`;
}

/** "Still decoding N of M VINs…" while vPIC hasn't answered for every VIN; null when done. */
export function decodePendingNote(decode: Maybe<DecodeSummary>): string | null {
  if (!decode) return null;
  if (decode.vpic_available === false && decode.pending > 0) {
    return `The VIN decoder (NHTSA vPIC) isn't answering — ${formatCount(decode.pending)} of ${formatCount(decode.vins_total)} VINs aren't decoded yet. Refresh later to fill them in.`;
  }
  if (decode.pending > 0) {
    return `${formatCount(decode.pending)} of ${formatCount(decode.vins_total)} VINs are still being decoded — refresh to fill in make, model and year.`;
  }
  return null;
}

/** Average fleet age: `3.46` → "3.5"; null → "—". */
export function formatAgeYears(value: Maybe<number>): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH;
  return Number(value.toFixed(1)).toLocaleString("en-US");
}

/** Whether any fleet row carries the (reserved) cross-fleet figures — the columns show only then. */
export function hasOtherFleetFigures(rows: readonly Maybe<FleetRow>[]): boolean {
  return rows.some(
    (row) =>
      (row?.seen_in_other_fleets ?? null) !== null ||
      (row?.seen_in_other_fleets_pct ?? null) !== null,
  );
}

/** Ranked breakdown rows with their share of the total, biggest first, capped at `limit`. */
export function rankBreakdown(
  items: Maybe<readonly LabelCount[]>,
  limit = 8,
): { label: string; count: number; share: number; rest: number }[] {
  const rows = (items ?? []).filter((item) => item.count > 0);
  const total = rows.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return [];
  const sorted = [...rows].sort((a, b) => b.count - a.count);
  const shown = sorted.slice(0, limit);
  const rest = sorted.slice(limit).reduce((sum, item) => sum + item.count, 0);
  return shown.map((item, index) => ({
    label: clean(item.label) ?? DASH,
    count: item.count,
    share: item.count / total,
    // The tail is reported once, on the last shown row.
    rest: index === shown.length - 1 ? rest : 0,
  }));
}

export type InspectionResult =
  | { kind: "unknown" }
  | { kind: "clean" }
  | { kind: "issues"; violations: number; outOfService: number };

/** An inspection's result chip: clean, "2 viol" / "1 OOS", or unknown when FMCSA gave neither count. */
export function inspectionResult(
  inspection: Pick<UnitInspection, "violations" | "out_of_service">,
): InspectionResult {
  const violations = inspection.violations;
  const outOfService = inspection.out_of_service;
  if (violations === undefined && outOfService === undefined) return { kind: "unknown" };
  if ((violations ?? 0) === 0 && (outOfService ?? 0) === 0) return { kind: "clean" };
  return { kind: "issues", violations: violations ?? 0, outOfService: outOfService ?? 0 };
}

/** "Walk-Around", else "Level 3", else "—". */
export function inspectionLevel(inspection: Pick<UnitInspection, "level" | "level_name">): string {
  return (
    clean(inspection.level_name) ??
    (inspection.level !== null && inspection.level !== undefined
      ? `Level ${inspection.level}`
      : DASH)
  );
}
