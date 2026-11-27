import {
  RecurringChargedPer,
  type CompanySummary,
  type RecurringChargeRead,
  type RecurringDeductionFrequency,
} from "@/shared/api/generated/models";

/** A charge targets at most one of these — none of the three is company overhead. */
export type RecurringChargeTargetKind = "driver" | "truck" | "trailer";

/** The "Charged per" choices, in the order the form lists them. */
export const CHARGED_PER_OPTIONS: { value: RecurringChargedPer; label: string }[] = [
  { value: RecurringChargedPer.flat, label: "Flat" },
  { value: RecurringChargedPer.mile, label: "Mile" },
  { value: RecurringChargedPer.loaded_mile, label: "Loaded mile" },
  { value: RecurringChargedPer.empty_mile, label: "Empty mile" },
];

/**
 * A rate over the miles of the driver's statement rather than a fixed
 * `amount × quantity`: the backend reads `rate` and ignores `amount`, `quantity`
 * and `frequency`, and only a driver can carry one.
 */
export const isPerMileCharge = (chargedPer: RecurringChargedPer | null | undefined): boolean =>
  chargedPer != null && chargedPer !== RecurringChargedPer.flat;

/** Flat row for the recurring-charges table. */
export interface RecurringChargeRow {
  id: string;
  uuid: string;
  /** The company the charge belongs to — the Company column under several companies. */
  company: CompanySummary;
  /** At most one of these three is set — none means company overhead. */
  driver_uuid: string | null;
  truck_uuid: string | null;
  trailer_uuid: string | null;
  /** Driver name / "Truck #1234" / "Trailer #5678" / "Company" — whichever of
   * driver/truck/trailer the backend set, or company overhead when none is. */
  targetName: string;
  /** The deduction's financial type — its name is the label. Replaced free-text `name`. */
  financial_type_uuid: string;
  financial_type_name: string;
  description: string | null;
  /** On a per-mile charge this is the rate rounded to cents — show `rate` there. */
  amount: string;
  /** `flat` for every charge created before per-mile charges existed. */
  charged_per: RecurringChargedPer;
  /** The per-mile rate, up to 4 decimals; null on a flat charge. */
  rate: string | null;
  /** Units the amount covers; null/empty = flat amount. Not read on a per-mile charge. */
  quantity: string | null;
  /** Not read on a per-mile charge — that one is on every statement of the driver. */
  frequency: RecurringDeductionFrequency;
  /** Replaces the removed `status` enum. */
  is_active: boolean;
  effective_from: string | null;
  effective_to: string | null;
  notes: string | null;
}

const targetName = (rec: RecurringChargeRead): string => {
  if (rec.driver) return rec.driver.full_name;
  if (rec.truck) return `Truck #${rec.truck.number}`;
  if (rec.trailer) return `Trailer #${rec.trailer.number}`;
  return "Company";
};

export const mapRecurringChargeToRow = (rec: RecurringChargeRead): RecurringChargeRow => ({
  id: rec.uuid,
  uuid: rec.uuid,
  company: rec.company,
  driver_uuid: rec.driver?.uuid ?? null,
  truck_uuid: rec.truck?.uuid ?? null,
  trailer_uuid: rec.trailer?.uuid ?? null,
  targetName: targetName(rec),
  financial_type_uuid: rec.financial_type.uuid,
  financial_type_name: rec.financial_type.name,
  description: rec.description ?? null,
  amount: rec.amount,
  charged_per: rec.charged_per ?? RecurringChargedPer.flat,
  rate: rec.rate ?? null,
  quantity: rec.quantity ?? null,
  frequency: rec.frequency,
  is_active: rec.is_active,
  effective_from: rec.effective_from ?? null,
  effective_to: rec.effective_to ?? null,
  notes: rec.notes ?? null,
});
