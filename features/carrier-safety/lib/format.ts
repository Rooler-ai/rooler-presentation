/**
 * Display formatters for FMCSA data. The one rule they all share (handoff §0):
 * `null` / `undefined` means "FMCSA didn't say" and renders {@link DASH} —
 * never "No", never "0", never "$0". A real `0` or `false` is still shown.
 */

export const DASH = "—";

type Maybe<T> = T | null | undefined;

/** Any scalar as text; null/undefined/blank → "—", `false` → "No", `true` → "Yes". */
export function dash(value: Maybe<string | number | boolean>): string {
  if (value === null || value === undefined) return DASH;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return Number.isFinite(value) ? formatCount(value) : DASH;
  const trimmed = value.trim();
  return trimmed === "" ? DASH : trimmed;
}

/** `12940` → "12,940". */
export function formatCount(value: Maybe<number>): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH;
  return value.toLocaleString("en-US");
}

/** Whole US dollars (FMCSA's thousands are already converted): `750000` → "$750,000". */
export function formatUsd(value: Maybe<number>): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH;
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

/** Compact dollars for chips: `1000000` → "$1M", `75000` → "$75K". */
export function formatUsdCompact(value: Maybe<number>): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH;
  return `$${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;
}

/** A value already in percent (`19.3` → "19.3%"); `digits` caps the decimals. */
export function formatPercent(value: Maybe<number>, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH;
  return `${Number(value.toFixed(digits)).toLocaleString("en-US")}%`;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * `"2026-10-08"` → "10/08/2026" without a timezone shift (a bare date is not
 * midnight UTC). A full timestamp is shown as its local calendar date.
 */
export function formatDate(value: Maybe<string>): string {
  if (!value) return DASH;
  const bare = ISO_DATE.exec(value);
  if (bare) return `${bare[2]}/${bare[3]}/${bare[1]}`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return DASH;
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${mm}/${dd}/${date.getFullYear()}`;
}

/** `"2026-10-08"` / a timestamp → "Oct 2026" (records' month line, chart axes). */
export function formatMonth(value: Maybe<string>): string {
  if (!value) return DASH;
  const match = /^(\d{4})-(\d{2})/.exec(value);
  if (!match) return DASH;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return date.toLocaleString("en-US", { month: "short", year: "numeric" });
}

/** Record age for the Historical section: `0` → "this month", `1` → "1 month ago", `30` → "2 yr 6 mo ago". */
export function formatAgeMonths(months: Maybe<number>): string {
  if (months === null || months === undefined || !Number.isFinite(months) || months < 0) {
    return DASH;
  }
  if (months === 0) return "this month";
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest === 0 ? `${years} yr ago` : `${years} yr ${rest} mo ago`;
}

/** "USDOT 54283" — the carrier's id as FMCSA prints it. */
export function formatDot(dotNumber: Maybe<number | string>): string {
  if (dotNumber === null || dotNumber === undefined || String(dotNumber).trim() === "") return DASH;
  return `USDOT ${dotNumber}`;
}

/** MC dockets arrive digits only: `["136818"]` → "MC 136818". */
export function formatMc(mcNumbers: Maybe<readonly string[]>): string {
  if (!mcNumbers || mcNumbers.length === 0) return DASH;
  return mcNumbers.map((mc) => `MC ${mc}`).join(", ");
}

/** `"PHOENIX", "AZ"` → "PHOENIX, AZ"; either part may be missing. */
export function formatCityState(city: Maybe<string>, state: Maybe<string>): string {
  const parts = [city?.trim(), state?.trim()].filter((part): part is string => Boolean(part));
  return parts.length === 0 ? DASH : parts.join(", ");
}
