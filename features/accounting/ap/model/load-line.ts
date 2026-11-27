import type { PayrollLoadLineRead } from "@/shared/api/generated/models";
import type { CpmRates } from "@/shared/lib/pay-rate-breakdown";

/** `cpm_rates` is generated as an open record, so narrow the two legs we price. */
const toCpmRates = (raw: PayrollLoadLineRead["cpm_rates"]): CpmRates | null => {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const leg = (key: string): number | null => {
    const value = Number(record[key]);
    return Number.isFinite(value) ? value : null;
  };
  const loaded = leg("loaded");
  const deadhead = leg("deadhead");
  return loaded === null && deadhead === null ? null : { loaded, deadhead };
};

/** A load's pickup or delivery stop, as shown in the Trips table. */
export interface LoadLineStop {
  /** Stop sequence number (badge). */
  order: number | null;
  /** Human place label — place name, else "City, State". */
  address: string | null;
  /** Scheduled date/datetime (ISO), shown under the address. */
  scheduledDate: string | null;
}

export interface LoadLineRow {
  id: string;
  uuid: string;
  load_uuid: string;
  load_number: string | null;
  trip_uuid: string | null;
  pickup: LoadLineStop | null;
  delivery: LoadLineStop | null;
  loaded_miles: string | null;
  empty_miles: string | null;
  total_miles: string | null;
  gross_rate: string;
  /**
   * `driver_pay / total_miles`, derived server-side — null when the line has no
   * miles. Replaced `pay_rate_snapshot`, which meant three different things
   * depending on pay method. Always $/mi, so it needs no contract to read.
   */
  effective_rate_per_mile: string | null;
  /** How the pay was priced: "cpm", "percentage", or null when no contract did. */
  rateType: string | null;
  /** Flat rate — CPM in cents, or the percent. Null when `cpmRates` drove it. */
  rateValue: string | null;
  /** Per-leg dollars per mile, when the contract prices loaded and deadhead apart. */
  cpmRates: CpmRates | null;
  driver_pay: string;
}

const waypointAddress = (
  wp: PayrollLoadLineRead["origin"] | PayrollLoadLineRead["destination"],
): string | null => {
  if (!wp) return null;
  // Show "City, State" (falling back to the place name only when both are absent).
  return [wp.city, wp.state].filter(Boolean).join(", ") || wp.place_name || null;
};

const toStop = (
  wp: PayrollLoadLineRead["origin"] | PayrollLoadLineRead["destination"],
): LoadLineStop | null => {
  if (!wp) return null;
  return {
    order: wp.order ?? null,
    address: waypointAddress(wp),
    scheduledDate: wp.scheduled_date ?? null,
  };
};

export const mapLoadLineToRow = (line: PayrollLoadLineRead): LoadLineRow => ({
  id: line.uuid,
  uuid: line.uuid,
  load_uuid: line.load.uuid,
  load_number: line.load?.load_number ?? null,
  trip_uuid: line.trip?.uuid ?? null,
  pickup: toStop(line.origin),
  delivery: toStop(line.destination),
  loaded_miles: line.loaded_miles ?? null,
  empty_miles: line.empty_miles ?? null,
  total_miles: line.total_miles ?? null,
  gross_rate: line.gross_rate,
  effective_rate_per_mile: line.effective_rate_per_mile ?? null,
  rateType: line.rate_type ?? null,
  rateValue: line.rate_value ?? null,
  cpmRates: toCpmRates(line.cpm_rates),
  driver_pay: line.driver_pay,
});
