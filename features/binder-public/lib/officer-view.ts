import { httpStatusOf } from "@/shared/lib";

/**
 * Pure helpers of the officer view: how a failure reads, the closing time,
 * the truck's lines and the document hints. No React, no I/O.
 */

/**
 * What a failed officer-view call means for the page:
 * - `not-found` — 404: the code is unknown or replaced (scan), the view or the document is unknown;
 * - `closed` — 410: the 2-hour view has closed, a new scan opens a new one;
 * - `rate-limited` — 429: too many scans or reads, wait a minute;
 * - `other` — network or server: retry.
 */
export type BinderErrorKind = "not-found" | "closed" | "rate-limited" | "other";

export function binderErrorKind(error: unknown): BinderErrorKind {
  switch (httpStatusOf(error)) {
    case 404:
      return "not-found";
    case 410:
      return "closed";
    case 429:
      return "rate-limited";
    default:
      return "other";
  }
}

/**
 * "12:24 PM CDT" — when the view closes, in the device's own time zone (the
 * officer's), named so a phone set to another zone does not mislead. `timeZone`
 * exists for tests. Null for a missing or unparsable timestamp.
 */
export function formatViewClosesAt(
  iso: string | null | undefined,
  timeZone?: string,
): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone,
  }).format(date);
}

/** "R84-9126 (TX)" — the plate with its state when known. */
export function plateLabel(
  plate: string | null | undefined,
  state: string | null | undefined,
): string | null {
  const number = plate?.trim();
  if (!number) return null;
  const code = state?.trim();
  return code ? `${number} (${code})` : number;
}

/** "2023 Freightliner Cascadia" — whatever of year, make and model is known. */
export function vehicleLabel(vehicle: {
  year?: number | null;
  make?: string | null;
  model?: string | null;
}): string | null {
  const parts = [vehicle.year ? String(vehicle.year) : null, vehicle.make, vehicle.model]
    .map((part) => part?.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : null;
}

/** The carrier's registration numbers as label + value pairs, in USDOT, MC order. */
export function carrierNumbers(carrier: {
  dot_number?: string | null;
  mc_number?: string | null;
}): { label: string; value: string }[] {
  const numbers: { label: string; value: string }[] = [];
  const dot = carrier.dot_number?.trim();
  const mc = carrier.mc_number?.trim();
  if (dot) numbers.push({ label: "USDOT", value: dot });
  if (mc) numbers.push({ label: "MC", value: mc });
  return numbers;
}

/** "tel:+17135550100" — digits only (a leading + kept); null when there are no digits. */
export function telHref(phone: string | null | undefined): string | null {
  const raw = phone?.trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  return `tel:${raw.startsWith("+") ? "+" : ""}${digits}`;
}

/**
 * The hint under a document: whether the officer may expect a paper copy too
 * (`paper_too`) or the electronic copy is enough (`electronic_ok`). Unknown → none.
 */
export function mediumHint(medium: string | null | undefined): string | null {
  switch (medium) {
    case "paper_too":
      return "Paper copy in the cab too";
    case "electronic_ok":
      return "Electronic copy is OK";
    default:
      return null;
  }
}
