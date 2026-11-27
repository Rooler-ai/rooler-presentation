import { ChargeKind, RecurringChargedPer } from "@/shared/api/generated/models";

import { formatApRate } from "../lib/formatters";

import type {
  AppAccountingApResponsesSummariesFinancialTypeSummary as FinancialTypeSummary,
  ChargeLineRead,
} from "@/shared/api/generated/models";

export interface ChargeLineRow {
  id: string;
  uuid: string;
  /** What the charge is for. Replaces the old `category` enum; set at creation
   * and immutable afterwards (`ChargeLineUpdate` doesn't accept it). */
  financialType: FinancialTypeSummary | null;
  description: string | null;
  amount: string;
  /** Units the amount covers; null/empty = flat amount. */
  quantity: string | null;
  notes: string | null;
  is_included: boolean;
  /** When the line was attached to a settlement. */
  includedAt: string | null;
  /**
   * Where the line came from, stated by the API rather than inferred from which
   * FK happens to be set: `balance` (a scheduled installment), `recurring`,
   * `toll` / `fuel` (chargebacks), `one_time` (ad-hoc).
   */
  kind: ChargeKind | null;
  /** Set when this line was seeded from a recurring-charge template. */
  recurring_charge_uuid: string | null;
  /**
   * The template behind a recurring line. A recurring charge line carries
   * `financial_type: null` — its type lives on the template — so this is where
   * the label comes from for those rows.
   */
  recurringFinancialType: FinancialTypeSummary | null;
  /** The template's per-driver detail ("Kenworth T680, lease #4471"), not its label. */
  recurringDescription: string | null;
  /**
   * What the template is charged per. Anything but `flat` is a rate over the
   * statement's miles: the line's `quantity` is those miles and its amount is
   * `quantity × recurringRate`. Null when the line has no template.
   */
  recurringChargedPer: RecurringChargedPer | null;
  /** The template's per-mile rate, up to 4 decimals; null on a flat charge. */
  recurringRate: string | null;
  /**
   * Someone typed this line's amount by hand. On a per-mile line it also means
   * the amount no longer follows the miles, so it may not equal quantity × rate.
   * Always false on a line that did not come from a recurring charge.
   */
  amountOverridden: boolean;
  installment_uuid: string | null;
  balance_uuid: string | null;
  /**
   * Balance-kind context. A recovery line carries `financial_type: null` on
   * purpose — its type would be category `balance`, which a charge line may not
   * hold — so the account it pays down is what names it.
   */
  balanceTypeName: string | null;
  /** `balance − target_balance`, floored at 0 — what the account still owes. */
  balanceRemaining: string | null;
  /** "3 of 12" for a scheduled installment. */
  installmentNumber: number | null;
  installmentTotal: number | null;
  /** Recomputed, not fixed at creation — the schedule resyncs when one is skipped. */
  installmentIsLast: boolean;
  /**
   * Set once the parent payroll line settled. An applied installment with this
   * null is committed to a settlement but the money has not moved yet.
   */
  installmentRealizedAt: string | null;
}

const CHARGED_PER_VALUES: readonly string[] = Object.values(RecurringChargedPer);

/** The summary types `charged_per` as a bare string — keep only the values we know. */
const toChargedPer = (value: string | null | undefined): RecurringChargedPer | null =>
  value != null && CHARGED_PER_VALUES.includes(value) ? (value as RecurringChargedPer) : null;

export const mapChargeLineToRow = (line: ChargeLineRead): ChargeLineRow => ({
  id: line.uuid,
  uuid: line.uuid,
  kind: line.kind ?? null,
  financialType: line.financial_type ?? null,
  description: line.description ?? null,
  amount: line.amount,
  quantity: line.quantity ?? null,
  notes: line.notes ?? null,
  is_included: line.is_included,
  includedAt: line.included_at ?? null,
  recurring_charge_uuid: line.recurring_charge?.uuid ?? null,
  recurringFinancialType: line.recurring_charge?.financial_type ?? null,
  recurringDescription: line.recurring_charge?.description ?? null,
  recurringChargedPer: toChargedPer(line.recurring_charge?.charged_per),
  recurringRate: line.recurring_charge?.rate ?? null,
  amountOverridden: line.amount_overridden ?? false,
  installment_uuid: line.installment?.uuid ?? null,
  balance_uuid: line.balance?.uuid ?? null,
  balanceTypeName: line.balance?.financial_type?.name?.trim() ?? null,
  balanceRemaining: line.balance?.remaining ?? null,
  installmentNumber: line.installment?.installment_number ?? null,
  installmentTotal: line.installment?.total_installments ?? null,
  installmentIsLast: line.installment?.is_last ?? false,
  installmentRealizedAt: line.installment?.realized_at ?? null,
});

/**
 * Lines the backend owns — seeded from a recurring charge, an installment, or a
 * driver balance. They were previously identified by a system-only category;
 * with categories gone, the originating reference is the signal.
 */
export const isSystemManagedChargeLine = (row: ChargeLineRow): boolean =>
  row.kind !== null && row.kind !== ChargeKind.one_time;

/** Seeded from a recurring template — the Recurring tab's rows. */
export const isRecurringChargeLine = (row: ChargeLineRow): boolean =>
  row.kind === ChargeKind.recurring;

/**
 * What the charge is for. A manual line names its own `financial_type`; a
 * recurring one leaves it null and the template names it. Balance-recovery lines
 * carry neither on purpose — their type would be category `balance`, which a
 * charge line may not hold — so they fall back to their description.
 */
export const chargeLineTypeLabel = (row: ChargeLineRow): string | null =>
  row.financialType?.name?.trim() ||
  row.recurringFinancialType?.name?.trim() ||
  row.balanceTypeName ||
  null;

/** Seeded from a per-mile template: the amount is a rate over the statement's miles. */
export const isPerMileChargeLine = (row: ChargeLineRow): boolean =>
  row.recurringChargedPer !== null && row.recurringChargedPer !== RecurringChargedPer.flat;

const MILES_UNITS: Record<RecurringChargedPer, string> = {
  [RecurringChargedPer.flat]: "",
  [RecurringChargedPer.mile]: "mi",
  [RecurringChargedPer.loaded_mile]: "loaded mi",
  [RecurringChargedPer.empty_mile]: "empty mi",
};

/**
 * How a per-mile line's amount was reached — "1,240.5 mi × $0.12", from the
 * line's miles (`quantity`) and the template's rate, not from amount ÷ quantity:
 * the amount is rounded to cents, the rate is not.
 *
 * Null when the line is not per-mile, when a part is missing, and once the
 * amount was typed by hand — it no longer follows the miles then, so the
 * calculation would not add up to what is shown.
 */
export const perMileChargeLineCalculation = (row: ChargeLineRow): string | null => {
  if (!isPerMileChargeLine(row) || row.amountOverridden) return null;
  if (!row.quantity || !row.recurringRate) return null;
  const miles = Number(row.quantity);
  if (!Number.isFinite(miles) || !Number.isFinite(Number(row.recurringRate))) return null;
  const unit = MILES_UNITS[row.recurringChargedPer ?? RecurringChargedPer.mile];
  return `${miles.toLocaleString("en-US", { maximumFractionDigits: 4 })} ${unit} × ${formatApRate(row.recurringRate)}`;
};
