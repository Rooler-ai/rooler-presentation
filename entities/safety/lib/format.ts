import { formatMoney } from "@/shared/lib/format";

const pointsFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/**
 * A points figure (Rooler's SMS numerator estimate). `null` means "not counted
 * yet" (a `report_only` inspection, a crash waiting on FMCSA) — an em dash,
 * never 0.
 */
export const formatPoints = (points: number | null | undefined): string =>
  points === null || points === undefined ? "—" : pointsFormatter.format(points);

/**
 * An amount that may not be in writing yet: `null` is "Not stated", never $0
 * (handoff README: `amount_claimed`, `claimed_against.value`).
 */
export const formatStatedMoney = (value: string | number | null | undefined): string =>
  value === null || value === undefined || value === "" ? "Not stated" : formatMoney(value);

/**
 * The backend writes company-less app links (`/safety/claims/{uuid}`,
 * `/safety/crashes/{uuid}?acknowledge_page=…`) — the same app-relative form
 * `ScopedLink` / `useScopedRouter` take, so this only normalizes the leading
 * slash. Absolute URLs pass through.
 */
export const companyHref = (link: string): string => {
  if (/^[a-z][a-z\d+.-]*:/i.test(link) || link.startsWith("//")) return link;
  return link.startsWith("/") ? link : `/${link}`;
};
