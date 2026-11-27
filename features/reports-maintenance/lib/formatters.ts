/**
 * `total_parts`/`total_labor`/`total_cost`/… arrive as decimal strings and
 * `odometer` as a plain number — the shared formatters already accept both,
 * so this feature has nothing local to add on top.
 */
export { formatDate, formatMoney, formatMiles } from "@/shared/lib/format";
