/**
 * Canonical display formatters shared across features. Presentation only —
 * no rounding the server would disagree with on totals. Feature `formatters.ts`
 * files alias these under their historical names (e.g. `formatBillMoney`);
 * copies that deviate on purpose stay local to their feature.
 */

import { format, isThisYear } from "date-fns";

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactUsdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const milesFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export interface FormatMoneyOptions {
  /** ISO 4217 currency code; defaults to `"USD"`. */
  currency?: string;
}

/** Decimal-string / number money → "$1,234.56" (— when missing, raw when non-numeric). */
export const formatMoney = (
  value: string | number | null | undefined,
  opts?: FormatMoneyOptions,
): string => {
  if (value === null || value === undefined || value === "") return "—";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return String(value);
  const currency = opts?.currency ?? "USD";
  if (currency === "USD") return usdFormatter.format(parsed);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(parsed);
};

/** Compact money for axis ticks: "$12K" — "$12,345.67" is tooltip territory. */
export const formatMoneyCompact = (value: number): string => compactUsdFormatter.format(value);

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * ISO date / datetime → "May 25, 2026" (— when missing/invalid). A bare date
 * ("2026-05-25") is a calendar day, not an instant: `new Date` would read it as
 * UTC midnight and show the day before anywhere west of UTC, so it is built in
 * local time instead.
 */
export const formatDate = (value: string | null | undefined): string => {
  if (!value) return "—";
  const dateOnly = DATE_ONLY_PATTERN.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
};

/** ISO datetime → "May 25, 2026, 02:30 PM" (— when missing/invalid). */
export const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
};

/** A time of day, then a zone at the very end: `Z`, `+05:00`, `+0500` or `+05`. */
const HAS_ZONE_PATTERN = /\d\d:\d\d.*(?:[zZ]|[+-]\d\d(?::?\d\d)?)$/;
/** `+05` — an offset in whole hours (Postgres writes it so), which `Date` does not read. */
const HOUR_ONLY_OFFSET_PATTERN = /([+-]\d\d)$/;

/**
 * A backend timestamp as the instant it names. The backend writes most of them
 * without a zone ("2026-09-10T11:20:00" — its naive UTC); `new Date` reads such
 * a string as LOCAL time, hours off anywhere but UTC, so it is read as UTC here.
 * A value that names its zone is left to say so. `null` when missing or
 * unreadable.
 *
 * It is for timestamps: a bare date ("2026-09-10") has no time to shift and
 * comes back as that day's UTC midnight, the way `new Date` reads it — show a
 * date with `formatDate`.
 */
export const parseServerDateTime = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const date = new Date(
    HAS_ZONE_PATTERN.test(value) ? value.replace(HOUR_ONLY_OFFSET_PATTERN, "$1:00") : `${value}Z`,
  );
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * `parseServerDateTime` for display: "Sep 10, 2026, 04:20 PM" in the reader's
 * own time (— when missing or unreadable). Use it instead of `formatDateTime`
 * for a timestamp the backend sends without a zone (a sync record's `synced_at`).
 */
export const formatServerDateTime = (value: string | null | undefined): string => {
  const date = parseServerDateTime(value);
  return date ? dateTimeFormatter.format(date) : "—";
};

/**
 * The day of a backend timestamp, in the reader's own time: "Sep 10, 2026"
 * (— when missing or unreadable). A zoneless timestamp is the backend's naive
 * UTC (`parseServerDateTime`): read as local by `formatDate`, one written just
 * after midnight UTC shows the next day west of UTC. A bare date is a calendar
 * day and is shown as it is.
 */
export const formatServerDate = (value: string | null | undefined): string => {
  if (!value || DATE_ONLY_PATTERN.test(value)) return formatDate(value);
  const date = parseServerDateTime(value);
  return date ? dateFormatter.format(date) : "—";
};

/** Number / decimal-string → "1,234 mi" (— when missing/invalid). */
export const formatMiles = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? `${milesFormatter.format(n)} mi` : "—";
};

/**
 * First letter upper-cased, the rest untouched ("in transit" → "In transit").
 * The one place this is spelled out: ESLint refuses `x.charAt(0).toUpperCase() +
 * x.slice(1)` anywhere else, where it had been retyped a hundred times.
 */
export const capitalize = (value: string): string =>
  // eslint-disable-next-line no-restricted-syntax -- the one definition
  value ? value.charAt(0).toUpperCase() + value.slice(1) : value;

/** snake_case enum value → "Title Case". */
export const titleCase = (value: string): string => value.split("_").map(capitalize).join(" ");

/** Avatar initials from a display name — first letters of the first two words. */
export const getInitials = (name: string | null | undefined): string => {
  if (!name) return "?";
  const names = name.trim().split(" ");
  if (names.length >= 2) return (names[0]?.[0] || "") + (names[1]?.[0] || "");
  return name.slice(0, 2).toUpperCase();
};

/** ISO `yyyy-mm-dd` → local Date (no timezone shift); `undefined` when unset/invalid. */
export function parseIsoDate(value: string): Date | undefined {
  if (!value) return undefined;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Date → ISO `yyyy-mm-dd` (local date, no timezone shift). */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${mo}-${d}`;
}

/**
 * "26 Sep (20:20)" — a timestamp in the reader's time zone, the year only when
 * it isn't this one; `—` when unset or unparsable. The task board's and the
 * load tasks' activity / reminder / created stamps.
 */
export function formatTaskDateTime(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return "—";
  return format(date, isThisYear(date) ? "d MMM (HH:mm)" : "d MMM yyyy (HH:mm)");
}

/**
 * "Jan 22, 20:00" — a timestamp in the reader's time zone, the year only when
 * it isn't this one; `—` when unset or unparsable. The design-refresh stamp
 * under a note or a comment (the PTI review card, Figma 6579:145743).
 */
export function formatShortDateTime(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return "—";
  return format(date, isThisYear(date) ? "MMM d, HH:mm" : "MMM d, yyyy, HH:mm");
}

const rateFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

/**
 * A per-unit rate (dollars per mile) → "$0.1234". Rates carry four decimals
 * ("0.1200"); trailing zeros are dropped but never below cents, so it still
 * reads as money ("$0.12", "$0.50", "$0.0525"). "—" when missing, the raw
 * value when it is not a number.
 */
export const formatRate = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? rateFormatter.format(parsed) : String(value);
};
