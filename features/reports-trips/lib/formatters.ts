import type { WaypointBrief } from "@/shared/api/generated/models";

const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const formatMoney = (value: number | null | undefined): string =>
  value === null || value === undefined ? "—" : usdFormatter.format(value);

export const formatMiles = (value: number | null | undefined): string =>
  value === null || value === undefined ? "—" : `${value.toLocaleString("en-US")} mi`;

export const formatRpm = (value: number | null | undefined): string =>
  value === null || value === undefined ? "—" : `$${value.toFixed(2)}`;

/** `"Acme Warehouse — Dallas, TX"`, degrading gracefully as fields go missing. */
export const formatWaypoint = (wp: WaypointBrief | null | undefined): string => {
  if (!wp) return "—";
  const location = [wp.city, wp.state].filter(Boolean).join(", ");
  if (wp.name && location) return `${wp.name} — ${location}`;
  return wp.name || location || "—";
};

export { formatDate } from "@/shared/lib/format";
