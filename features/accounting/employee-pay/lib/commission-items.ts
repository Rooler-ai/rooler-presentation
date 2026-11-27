import { formatCommissionPercent } from "@/entities/employee";
import { CommissionRateType } from "@/shared/api/generated/models";
import type {
  CommissionItem,
  CommissionItems,
  CommissionStop,
} from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";

/** Where an item's own page is: a load, or the candidate who was hired. Unknown type → no link. */
export const commissionItemHref = (item: Pick<CommissionItem, "type" | "uuid">): string | null => {
  if (!item.uuid) return null;
  if (item.type === "load") return `/loads/${item.uuid}`;
  if (item.type === "hired_driver") return `/hr/candidates/${item.uuid}`;
  return null;
};

/** How the counted items are priced, in words: "2%" or "$50.00 per load". */
export const commissionRateLabel = (
  terms: Pick<
    CommissionItems,
    "commission_rate_type" | "commission_percent" | "commission_unit_amount" | "unit_label"
  >,
): string =>
  terms.commission_rate_type === CommissionRateType.per_unit
    ? `${formatMoney(terms.commission_unit_amount)} per ${terms.unit_label || "item"}`
    : formatCommissionPercent(terms.commission_percent);

/**
 * The basis counts loads — the ones the person dispatched or their team
 * delivered — and not, say, hired drivers. No basis at all is the default,
 * dispatched loads. Read off the key, which is on the line itself, so the
 * tab can be named before the items arrive.
 */
export const isLoadBasis = (basis: string | null | undefined): boolean =>
  !basis || basis.endsWith("loads");

/**
 * The name of the tab that lists what the commission is counted from. Loads
 * are a driver's statement's "Trips", and are called that here too; anything
 * else that is counted (hired drivers) or typed keeps the plain name.
 */
export const commissionTabLabel = (basis: string | null | undefined): "Trips" | "Commission" =>
  isLoadBasis(basis) ? "Trips" : "Commission";

/** The counted unit in words: a load is a "trip" on this page, as on a driver's. */
export const commissionUnitLabel = (
  basis: string | null | undefined,
  unitLabel: string | null | undefined,
): string | null => (isLoadBasis(basis) ? "trip" : unitLabel?.trim() || null);

/**
 * How one item's share is reached — the "Pay rate" of a driver's trip: "2% of
 * $1,400.00", or "$50.00 per hired driver" for a sum per item.
 */
export const commissionItemRate = (
  terms: Pick<
    CommissionItems,
    "commission_rate_type" | "commission_percent" | "commission_unit_amount" | "unit_label"
  >,
  item: Pick<CommissionItem, "amount">,
): string =>
  terms.commission_rate_type === CommissionRateType.per_unit
    ? commissionRateLabel(terms)
    : `${formatCommissionPercent(terms.commission_percent)} of ${formatMoney(item.amount)}`;

/** A load's pickup or delivery as the Trips table names it: "City, ST", else the place's name. */
export const commissionStopAddress = (stop: CommissionStop | null | undefined): string | null => {
  if (!stop) return null;
  const place = [stop.city, stop.state]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
  return place || stop.place_name?.trim() || null;
};

/**
 * The miles of the listed loads together — the answer carries no miles total,
 * and every item is on the page. `null` when no item has miles, so the totals
 * row stays empty rather than saying "0 mi".
 */
export const sumCommissionMiles = (
  items: readonly Pick<CommissionItem, "total_miles">[],
): number | null => {
  let total = 0;
  let any = false;
  for (const item of items) {
    const miles = Number(item.total_miles);
    if (item.total_miles == null || item.total_miles === "" || !Number.isFinite(miles)) continue;
    total += miles;
    any = true;
  }
  return any ? Math.round(total * 100) / 100 : null;
};
