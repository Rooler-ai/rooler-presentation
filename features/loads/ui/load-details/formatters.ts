import { format } from "date-fns";

import { wallClockToDate } from "../../lib/wall-clock";
import type { Waypoint } from "../../model/types";

/**
 * A value as text, or "—" when there is none. Takes numbers too: the types call
 * `rate` and `weight` plain numbers, but a load read off a rate confirmation
 * arrives with them null, and `String(null)` puts the word "null" on screen.
 */
export const dash = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") return Number.isNaN(value) ? "—" : String(value);
  return value.trim() !== "" ? value : "—";
};

/** `$2,300.00` — money with cents (Total Pay, computed pay rows). */
export const formatMoneyExact = (value: number | null | undefined): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/** `$2,300.00` from a backend decimal string (financials payloads). */
export const formatMoneyDecimal = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  return formatMoneyExact(Number(value));
};

/** `1,430 mi` from a backend decimal string. */
export const formatMilesDecimal = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const miles = Number(value);
  if (Number.isNaN(miles)) return "—";
  return `${miles.toLocaleString("en-US", { maximumFractionDigits: 1 })} mi`;
};

/** `1,430.2 mi` from a numeric mileage (route preview / Routing page). */
export const formatMilesValue = (value: number | null | undefined): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value.toLocaleString("en-US", { maximumFractionDigits: 1 })} mi`;
};

/**
 * Where a fuel station sits along the trip, as a bare distance: `91.8 mi`.
 * A plan that starts at the truck buys on the drive TO the route too, and
 * those stations carry negative route miles — miles before the first stop —
 * so `-80` reads `80 mi before pickup`, never a minus sign.
 */
export const formatRouteMiles = (value: number | null | undefined): string => {
  if (value != null && value < 0) return `${formatMilesValue(-value)} before pickup`;
  return formatMilesValue(value);
};

/** The same position as a milepost in a sentence: `mile 91.8` / `80 mi before pickup`. */
export const formatRouteMilepost = (value: number | null | undefined): string => {
  if (value != null && value < 0) return formatRouteMiles(value);
  return `mile ${formatMilesValue(value).replace(" mi", "")}`;
};

/** `326.95 mi` — a route option's miles to the hundredth, as the provider returns them (Routing page). */
export const formatMilesExact = (value: number | null | undefined): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value.toLocaleString("en-US", { maximumFractionDigits: 2 })} mi`;
};

/** `40.0 gal` — fuel-plan volumes, always one decimal (a tenth is ~$0.35). */
export const formatGallons = (value: number | null | undefined): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} gal`;
};

/** `$3.199/gal` — pump prices are quoted to a tenth of a cent, so keep three. */
export const formatCpg = (value: number | null | undefined): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}/gal`;
};

/** `5h:07m:07s` from a duration in minutes (route preview / Routing page). */
export const formatDurationHms = (minutes: number | null | undefined): string => {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) return "—";
  const totalSeconds = Math.max(0, Math.round(minutes * 60));
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}h:${pad(m)}m:${pad(s)}s`;
};

/** `Jul 15, 2026, 12:32 PM` — Created At / Updated At rows. */
export const formatFullDateTime = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

/** `2026-04-20 (08:00)` — waypoint scheduled start/end. */
export const formatScheduled = (
  date: string | null | undefined,
  time: string | null | undefined,
): string => {
  if (!date) return "—";
  return time ? `${date} (${time.slice(0, 5)})` : date;
};

/**
 * `2026-04-20 (20:00)` — waypoint check in / check out timestamps. 24-hour,
 * like the appointments beside them (`formatScheduled`) and the edit fields
 * that set them — the same stop must not read "08:00" and "08:10AM".
 *
 * Read as wall clock, the way they are stored and the way the edit fields set
 * them: `new Date(value)` would re-print a `Z`-suffixed stamp in the viewer's
 * timezone, so the map card and the stop's own Check in field would disagree
 * about when the truck arrived.
 */
export const formatCheckTime = (value: string | null | undefined): string => {
  const date = wallClockToDate(value);
  return date ? format(date, "yyyy-MM-dd (HH:mm)") : "—";
};

/** `01:40:22` — elapsed time between check in and check out. */
export const formatLoadingDuration = (
  checkIn: string | null | undefined,
  checkOut: string | null | undefined,
): string => {
  // Both read the same way, so the gap between them is right whichever
  // convention the stamps carry.
  const start = wallClockToDate(checkIn)?.getTime();
  const end = wallClockToDate(checkOut)?.getTime();
  if (start === undefined || end === undefined || end < start) return "—";
  const totalSeconds = Math.floor((end - start) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(totalSeconds / 3600))}:${pad(Math.floor((totalSeconds % 3600) / 60))}:${pad(totalSeconds % 60)}`;
};

/** `Bremen, Indiana` — city/state pair used by the tapcard. */
export const formatCityState = (waypoint: Waypoint | undefined): string => {
  if (!waypoint?.place) return "—";
  const { city, state } = waypoint.place;
  return [city, state].filter(Boolean).join(", ") || "—";
};

export { capitalize } from "@/shared/lib/format";

/** `400 mi` — miles still to run to a stop (`Waypoint.miles_left`). */
export const formatMilesLeft = (value: number | null | undefined): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${Math.max(0, value).toLocaleString("en-US", { maximumFractionDigits: 0 })} mi`;
};

const KPH_PER_MPH = 1.609344;

/**
 * `50 mph` from the backend's **km/h** (`TripTruck.speed_kph`, BAC-338).
 *
 * The API unified both position feeds on km/h because the ELD provider reports
 * mph and the driver app km/h; the board is US freight and the Figma card reads
 * `50 mph`, so the conversion happens here, once, on the way to the screen.
 * Never render `speed_kph` raw — 97 km/h shown as "97 mph" is the exact 1.6×
 * error the backend change existed to prevent, only inverted.
 */
export const formatSpeedFromKph = (kph: number | null | undefined): string => {
  if (kph === null || kph === undefined || Number.isNaN(kph)) return "—";
  return `${Math.round(kph / KPH_PER_MPH)} mph`;
};

/** How stale a telematics reading is, and how sure we are of that. */
export type PositionAge = "fresh" | "stale" | "unknown";

/** Older than this, a reading is a claim about the past, not the present. */
const STALE_AFTER_MS = 15 * 60_000;

/**
 * Telematics refreshes on a ~10-minute beat, so a position is routinely
 * minutes old — at highway speed nine minutes is about ten miles. `null` is
 * `unknown`, never `fresh`: the feed gave no timestamp, so the reading's age is
 * simply not known and must not be dressed up as current.
 */
export const positionAge = (positionAt: string | null | undefined, nowMs: number): PositionAge => {
  if (!positionAt) return "unknown";
  const taken = new Date(positionAt).getTime();
  if (Number.isNaN(taken)) return "unknown";
  return nowMs - taken > STALE_AFTER_MS ? "stale" : "fresh";
};

/** `9 min ago` / `2 h ago` — how old a reading is, for the stale tooltip. */
export const formatPositionAge = (
  positionAt: string | null | undefined,
  nowMs: number,
): string | null => {
  if (!positionAt) return null;
  const taken = new Date(positionAt).getTime();
  if (Number.isNaN(taken)) return null;
  const minutes = Math.max(0, Math.round((nowMs - taken) / 60_000));
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min ago`;
};

/**
 * `12h 40m 20s` — time LEFT until an ETA timestamp, not the timestamp itself
 * (Figma 2932:75255 shows a countdown). An ETA already in the past collapses to
 * `0h 00m 00s` rather than counting up: a stale ETA is not a negative one.
 */
export const formatEtaRemaining = (eta: string | null | undefined, nowMs: number): string => {
  if (!eta) return "—";
  const target = new Date(eta).getTime();
  if (Number.isNaN(target)) return "—";
  const totalSeconds = Math.max(0, Math.floor((target - nowMs) / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}h ${pad(m)}m ${pad(s)}s`;
};

/** The address pieces a saved fuel-stop row carries — every one of them nullable. */
export interface FuelStopAddress {
  street_address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
}

/**
 * The catalog address of a fuel stop, as much of it as the row carries.
 *
 * Every piece is nullable: a stop whose catalog row was deleted, or that was
 * never catalog-backed, still has city and state. So the pieces drop out
 * individually instead of the whole line collapsing — a town is a worse answer
 * than a street, but it is a far better one than a dash.
 */
export function formatStopAddress(stop: FuelStopAddress): string {
  const town = [stop.city, stop.state].filter(Boolean).join(" ");
  const line = [stop.street_address?.trim(), town, stop.zip?.trim()]
    .filter((part) => Boolean(part))
    .join(" ");
  return line || "—";
}
