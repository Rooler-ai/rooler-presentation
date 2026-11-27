import { CommissionRateType } from "@/shared/api/generated/models";
import type { CommissionBasisRead } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";

/** `"2.00"` → `"2%"`, `"12.50"` → `"12.5%"`; nothing or not a number → `"—"`. */
export const formatCommissionPercent = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "—";
  return `${parsed.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
};

/**
 * What a commission is counted from and how it is priced — the contract's
 * `commission_basis` (a key of `GET …/employee-contracts/commission-bases`),
 * `commission_rate_type` and the figure of that type. The same three fields
 * are on a pay line, so both read through here.
 */
export interface CommissionTerms {
  commission_basis?: string | null;
  commission_rate_type?: string | null;
  commission_percent?: string | number | null;
  commission_unit_amount?: string | number | null;
}

/** The basis every contract had before bases existed, and the backend's default. */
export const DEFAULT_COMMISSION_BASIS = "dispatched_loads";

/** The basis that counts nothing: the accountant types the commission each month. */
export const MANUAL_COMMISSION_BASIS = "manual";

export const COMMISSION_RATE_TYPE_LABELS: Record<CommissionRateType, string> = {
  [CommissionRateType.percent]: "Percent",
  [CommissionRateType.per_unit]: "Fixed sum",
};

export const isCommissionRateType = (value: unknown): value is CommissionRateType =>
  value === CommissionRateType.percent || value === CommissionRateType.per_unit;

/** A basis with no rate type at all is typed by hand, whatever its key. */
export const isManualBasis = (
  key: string | null | undefined,
  basis?: Pick<CommissionBasisRead, "rate_types"> | null,
): boolean => key === MANUAL_COMMISSION_BASIS || (basis != null && basis.rate_types.length === 0);

export const findCommissionBasis = (
  bases: readonly CommissionBasisRead[] | null | undefined,
  key: string | null | undefined,
): CommissionBasisRead | undefined =>
  bases?.find((basis) => basis.key === (key || DEFAULT_COMMISSION_BASIS));

/** "load" + 1 → "1 load"; "hired driver" + 3 → "3 hired drivers"; no label → "3 items". */
export const formatUnitCount = (count: number, unitLabel?: string | null): string => {
  const unit = unitLabel?.trim() || "item";
  return `${count.toLocaleString("en-US")} ${count === 1 ? unit : `${unit}s`}`;
};

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

const present = (value: string | number | null | undefined): value is string | number =>
  value !== null && value !== undefined && value !== "";

/**
 * The commission rule in one phrase, in the backend's own words for the basis:
 * "2% of loads the person dispatched", "$50.00 per load", "$300.00 per hired
 * driver", "commission typed each month". Without the list of bases (not
 * loaded, or the viewer may not read contracts) the basis is left unnamed:
 * "2% commission", "$50.00 per item". Nothing to say → `null`.
 */
export const describeCommission = (
  terms: CommissionTerms,
  bases?: readonly CommissionBasisRead[] | null,
): string | null => {
  const basis = findCommissionBasis(bases, terms.commission_basis);
  if (isManualBasis(terms.commission_basis, basis)) return "commission typed each month";
  if (terms.commission_rate_type === CommissionRateType.per_unit) {
    if (!present(terms.commission_unit_amount)) return null;
    return `${formatMoney(terms.commission_unit_amount)} per ${basis?.unit_label || "item"}`;
  }
  if (!present(terms.commission_percent)) return null;
  const percent = formatCommissionPercent(terms.commission_percent);
  return basis ? `${percent} of ${lowerFirst(basis.label)}` : `${percent} commission`;
};
