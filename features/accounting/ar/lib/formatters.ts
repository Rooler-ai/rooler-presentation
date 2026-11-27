import { formatDate, formatDateTime, titleCase } from "@/shared/lib/format";

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Rates from API as fraction (0–1) or percent (e.g. 92 → 92%). */
export const formatArRate = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  const pct = n >= 0 && n <= 1 ? n * 100 : n;
  return `${pct.toLocaleString("en-US", { maximumFractionDigits: 4 })}%`;
};

export const formatArMoney = (value: string): string => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return value;
  }
  return usdFormatter.format(parsed);
};

export const formatArDate = formatDate;

export const formatArDateTime = formatDateTime;

/**
 * Place label for an `ArWaypointBrief` — "City, ST", falling back to the place
 * name. The brief is flat (city/state/name on the waypoint itself), so there is
 * no nested `place` to unwrap.
 */
export const formatArWaypointPlace = (
  waypoint:
    { city?: string | null; state?: string | null; name?: string | null } | null | undefined,
): string => {
  if (!waypoint) return "—";
  const location = [waypoint.city, waypoint.state]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
  return location || waypoint.name?.trim() || "—";
};

export const formatArStatus = titleCase;

/**
 * Use for an AR *batch* status; {@link formatArStatus} for load/waypoint/invoice statuses.
 * Every batch status title-cases cleanly (`posted` → "Posted"), so this delegates
 * straight through — kept as a named entry point in case one ever needs an override.
 */
export const formatArBatchStatus = (status: string): string => formatArStatus(status);
