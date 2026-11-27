import type { VehicleClaimsBalanceRow } from "@/shared/api/generated/models";
import type { StatTrendCardProps } from "@/shared/ui";

import type { ClaimRow } from "../model";

/**
 * A claim is settled once it is closed (`open` | `closed` | `reopened` — how it
 * ended is its outcome, not a status). Open and reopened still count as
 * outstanding.
 */
const SETTLED_CLAIM_STATUSES = new Set(["closed"]);

/**
 * "24.6K" / "540" — the amount without its currency symbol, which the card
 * renders separately and faded (`valuePrefix`, Figma 1578:116530). Compact
 * because a 200px card has to hold the figure on one line.
 */
export const formatCompactAmount = (value: number): string =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    // Without an explicit minimum, compact notation pads whole numbers to the
    // fraction limit ("$0.0", "$5.0K") on current ICU builds.
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value);

const sumOwed = (claims: ClaimRow[]): number =>
  claims.reduce((total, claim) => total + (claim.amount ?? 0), 0);

/** The caption under a claim figure — "12 cases" / "1 case". */
export const casesCaption = (count: number): StatTrendCardProps["trend"] => ({
  label: `${count} ${count === 1 ? "case" : "cases"}`,
  direction: "none",
  tone: "muted",
});

/** Balance, closed claims, open claims — always all three, in that order. */
export type ClaimKpiCards = [StatTrendCardProps, StatTrendCardProps, StatTrendCardProps];

/**
 * The money read-out over a set of claims, derived from the rows themselves
 * rather than a summary endpoint — there isn't one, and these are sums over a
 * list the host already holds. Pass a drained list: a partially-paged one would
 * silently under-count.
 *
 * "Balance" is everything ever claimed; the two cards beside it split that by
 * whether the file is settled. Shared by the driver detail page's Safety tab
 * (Figma 1578:116503) and the truck detail page's Claims tab (Figma
 * 2044:168622), which draws exactly these three cards and nothing else.
 */
export const buildClaimKpis = (claims: ClaimRow[]): ClaimKpiCards => {
  const settled = claims.filter((claim) => SETTLED_CLAIM_STATUSES.has(claim.status));
  const outstanding = claims.filter((claim) => !SETTLED_CLAIM_STATUSES.has(claim.status));

  return [
    {
      label: "Balance",
      valuePrefix: "$",
      value: formatCompactAmount(sumOwed(claims)),
      trend: casesCaption(claims.length),
    },
    {
      label: "Closed claims",
      valuePrefix: "$",
      value: formatCompactAmount(sumOwed(settled)),
      trend: casesCaption(settled.length),
    },
    {
      // Black like its neighbours (Figma 1578:116530) — the strip reads as one
      // row of figures, and colouring this one red made it look like an error
      // rather than a total.
      label: "Open claims",
      valuePrefix: "$",
      value: formatCompactAmount(sumOwed(outstanding)),
      trend: casesCaption(outstanding.length),
    },
  ];
};

/** The snapshot serializes money as decimal strings; missing row reads as $0. */
const parseAmount = (value: string | undefined): number => (value == null ? 0 : Number(value));

/**
 * The same three cards, but read off the server's claims-balance snapshot
 * (`GET /analytics/vehicle-claims-balance`) instead of summed over rows — the
 * vehicle detail pages have a real aggregate to lean on, so their strip no
 * longer depends on the table's list being fully drained. `null` (no row for
 * the vehicle) renders as three zeroed cards, same as an empty claim list.
 */
export const buildClaimBalanceKpis = (row: VehicleClaimsBalanceRow | null): ClaimKpiCards => [
  {
    label: "Balance",
    valuePrefix: "$",
    value: formatCompactAmount(parseAmount(row?.balance)),
    trend: casesCaption(row?.balance_cases ?? 0),
  },
  {
    label: "Closed claims",
    valuePrefix: "$",
    value: formatCompactAmount(parseAmount(row?.closed_claims_amount)),
    trend: casesCaption(row?.closed_claims_cases ?? 0),
  },
  {
    // Black like its neighbours — see the note on `buildClaimKpis` above.
    label: "Open claims",
    valuePrefix: "$",
    value: formatCompactAmount(parseAmount(row?.open_claims_amount)),
    trend: casesCaption(row?.open_claims_cases ?? 0),
  },
];
