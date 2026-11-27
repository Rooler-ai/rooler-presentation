/**
 * Pure derivations for the "overview" group (header, profile card, Overview
 * and Risk sections). Same rule as `lib/format`: `null` / `undefined` means
 * "FMCSA didn't say" — a part that isn't known is dropped or shown as "—",
 * never as "No" or "0".
 */

import type {
  CarrierAddress,
  CarrierAssociationsResponse,
  CarrierEquipment,
  CarrierOperation,
  CarrierProfile,
  CarrierStatus,
  InspectionRate,
  OverallSignal,
  RiskCategory,
  RiskFactor,
  RiskGrade,
  RiskStatus,
  SafetyRating,
  SignalStatus,
} from "@/shared/api/generated/models";

import { formatCount } from "../../lib/format";
import { capitalize } from "@/shared/lib/format";

type Maybe<T> = T | null | undefined;

/** Visual tone shared by badges, icons and bars — mapped to token classes in the UI. */
export type Tone = "positive" | "caution" | "negative" | "neutral";

// ── Header ───────────────────────────────────────────────────────────

const STATUS_LABEL: Record<CarrierStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  pending: "Pending",
};

/** Registration status chip; `null` when FMCSA didn't say (the chip is then omitted). */
export function carrierStatusBadge(
  status: Maybe<CarrierStatus>,
): { label: string; tone: Tone } | null {
  if (!status) return null;
  const tone: Tone =
    status === "active" ? "positive" : status === "inactive" ? "negative" : "caution";
  return { label: STATUS_LABEL[status] ?? status, tone };
}

/** The headline badge from `live.allowed_to_operate`; `null` = FMCSA didn't say. */
export function allowedToOperateBadge(
  allowed: Maybe<boolean>,
): { label: string; tone: Tone } | null {
  if (allowed === null || allowed === undefined) return null;
  return allowed
    ? { label: "Allowed to operate", tone: "positive" }
    : { label: "Not allowed to operate", tone: "negative" };
}

const SAFETY_RATING_LABEL: Record<SafetyRating, string> = {
  satisfactory: "Satisfactory",
  conditional: "Conditional",
  unsatisfactory: "Unsatisfactory",
};

/** Most carriers were never rated (handoff §2): `null` reads "Not rated". */
export function safetyRatingBadge(rating: Maybe<SafetyRating>): { label: string; tone: Tone } {
  if (!rating) return { label: "Not rated", tone: "neutral" };
  const tone: Tone =
    rating === "satisfactory" ? "positive" : rating === "conditional" ? "caution" : "negative";
  return { label: SAFETY_RATING_LABEL[rating] ?? rating, tone };
}

const OPERATION_LABEL: Record<CarrierOperation, string> = {
  interstate: "Interstate",
  intrastate_hazmat: "Intrastate (hazmat)",
  intrastate_non_hazmat: "Intrastate (non-hazmat)",
};

export function carrierOperationLabel(operation: Maybe<CarrierOperation>): string | null {
  if (!operation) return null;
  return OPERATION_LABEL[operation] ?? operation;
}

/** FMCSA prints classifications upper-case ("AUTHORIZED FOR HIRE") — title-case them for chips. */
export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/(^|[\s/(-])([a-z])/g, (_, lead: string, char: string) => lead + char.toUpperCase());
}

/**
 * "Related carriers (N)": the §11 summary's `connected_companies` when the
 * backend sent one, otherwise the rows. `null` while unknown (loading / failed).
 */
export function relatedCarriersCount(data: Maybe<CarrierAssociationsResponse>): number | null {
  if (!data) return null;
  return data.summary?.connected_companies ?? data.associations.length;
}

// ── Profile card ─────────────────────────────────────────────────────

const clean = (value: Maybe<string>): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

/** Street line + "CITY, ST ZIP" line; empty when FMCSA sent no part of the address. */
export function addressLines(address: Maybe<CarrierAddress>): string[] {
  if (!address) return [];
  const street = clean(address.street);
  const cityState = [clean(address.city), clean(address.state)].filter(Boolean).join(", ");
  const locality = [cityState, clean(address.zip)].filter(Boolean).join(" ");
  const country = clean(address.country);
  const lines = [street, locality || null].filter((line): line is string => Boolean(line));
  if (country && country !== "US" && lines.length > 0) lines.push(country);
  return lines;
}

/**
 * Whether the mailing address repeats the physical one. Only true when the
 * physical address has data — two empty addresses are "unknown", not "same".
 */
export function isSameAddress(
  physical: Maybe<CarrierAddress>,
  mailing: Maybe<CarrierAddress>,
): boolean {
  const a = addressLines(physical);
  const b = addressLines(mailing);
  if (a.length === 0 || b.length === 0) return false;
  return a.join("|").toUpperCase() === b.join("|").toUpperCase();
}

/** Trailers across owned / term-leased / trip-leased; `null` when no bucket says. */
export function totalTrailers(equipment: Maybe<CarrierEquipment>): number | null {
  if (!equipment) return null;
  const parts = [equipment.owned, equipment.term_leased, equipment.trip_leased]
    .map((bucket) => bucket?.trailers)
    .filter((n): n is number => typeof n === "number" && Number.isFinite(n));
  return parts.length === 0 ? null : parts.reduce((sum, n) => sum + n, 0);
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${formatCount(n)} ${n === 1 ? one : many}`;

/** "95 power units · 20 trailers · 85 drivers" — unknown parts are left out; `null` if none is known. */
export function fleetSummary(
  profile: Pick<CarrierProfile, "power_units" | "total_drivers" | "equipment">,
): string | null {
  const trailers = totalTrailers(profile.equipment);
  const parts = [
    typeof profile.power_units === "number" ? plural(profile.power_units, "power unit") : null,
    trailers !== null ? plural(trailers, "trailer") : null,
    typeof profile.total_drivers === "number" ? plural(profile.total_drivers, "driver") : null,
  ].filter((part): part is string => part !== null);
  return parts.length === 0 ? null : parts.join(" · ");
}

/** US numbers as "(463) 271-2179"; anything else verbatim. */
export function formatPhone(value: Maybe<string>): string | null {
  const raw = clean(value);
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  const local = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (local.length !== 10) return raw;
  return `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6)}`;
}

// ── Overview: OOS rates and SMS ──────────────────────────────────────

export const DEFAULT_NATIONAL_AVERAGE_YEARS = "2009–2010";

/** "FMCSA's national averages are from 2009–2010." — years from the response when it says. */
export function nationalAverageTooltip(years: Maybe<string>): string {
  const span = clean(years)?.replace("-", "–") ?? DEFAULT_NATIONAL_AVERAGE_YEARS;
  return `National averages are FMCSA's own, published for ${span} and not updated since. Above the average is worse.`;
}

/** Above the national average = worse (handoff §3); neutral when either side is unknown. */
export function oosTone(rate: Maybe<InspectionRate>): Tone {
  const value = rate?.out_of_service_rate;
  const average = rate?.national_average;
  if (typeof value !== "number" || typeof average !== "number") return "neutral";
  return value > average ? "negative" : "positive";
}

/** 0–100 for a CSS width; non-numbers → `null` (no bar). */
export function clampPercent(value: Maybe<number>): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(100, Math.max(0, value));
}

/** Bar scale for a group of OOS rates: the largest rate / average, rounded up to a 10, at least 10. */
export function oosScaleMax(rates: readonly Maybe<InspectionRate>[]): number {
  const values = rates.flatMap((rate) => [rate?.out_of_service_rate, rate?.national_average]);
  const max = Math.max(
    0,
    ...values.filter((n): n is number => typeof n === "number" && Number.isFinite(n)),
  );
  return Math.max(10, Math.ceil(max / 10) * 10);
}

// ── Risk factors (§15) ───────────────────────────────────────────────

export const RISK_CATEGORY_LABEL: Record<RiskCategory, string> = {
  safety_performance: "Safety performance",
  compliance_authority: "Compliance & authority",
  insurance_financial: "Insurance & financial",
  identity_associations: "Identity & associations",
  operations_scale: "Operations & scale",
};

const RISK_CATEGORY_ORDER = Object.keys(RISK_CATEGORY_LABEL) as RiskCategory[];

export interface RiskFactorGroup {
  key: string;
  label: string;
  factors: RiskFactor[];
}

/**
 * Factors grouped by `category` in the design's order, rows kept in the
 * backend's order. An unknown category lands in "Other" instead of vanishing.
 */
export function groupRiskFactors(factors: readonly RiskFactor[]): RiskFactorGroup[] {
  const byKey = new Map<string, RiskFactor[]>();
  for (const factor of factors) {
    const key = RISK_CATEGORY_ORDER.includes(factor.category) ? factor.category : "other";
    byKey.set(key, [...(byKey.get(key) ?? []), factor]);
  }
  const keys: string[] = [...RISK_CATEGORY_ORDER, "other"];
  return keys
    .filter((key) => byKey.has(key))
    .map((key) => ({
      key,
      label: key === "other" ? "Other" : RISK_CATEGORY_LABEL[key as RiskCategory],
      factors: byKey.get(key) ?? [],
    }));
}

export const RISK_STATUS_TONE: Record<RiskStatus, Tone> = {
  risk: "negative",
  caution: "caution",
  strength: "positive",
  info: "neutral",
};

/** Rooler's grade — the whole roll-up is ours (see the response `note`), never FMCSA's. */
export function riskGradeHeading(grade: Maybe<RiskGrade>): { label: string; tone: Tone } {
  switch (grade) {
    case "high":
      return { label: "High risk", tone: "negative" };
    case "medium":
      return { label: "Medium risk", tone: "caution" };
    case "low":
      return { label: "Low risk", tone: "positive" };
    default:
      return { label: "Not enough data to grade", tone: "neutral" };
  }
}

// ── MCS-150 signals (§17) ────────────────────────────────────────────

export const SIGNAL_STATUS_LABEL: Record<SignalStatus, string> = {
  fired: "Signal",
  clear: "Clear",
  insufficient_history: "Not enough history",
  unavailable: "Not available",
};

export function signalStatusTone(status: SignalStatus, severity: Maybe<string>): Tone {
  if (status === "clear") return "positive";
  if (status !== "fired") return "neutral";
  return severity === "critical" ? "negative" : "caution";
}

export const OVERALL_SIGNAL_LABEL: Record<OverallSignal, { label: string; tone: Tone }> = {
  critical: { label: "Critical signal", tone: "negative" },
  caution: { label: "Caution signal", tone: "caution" },
  ok: { label: "No signals", tone: "positive" },
  insufficient_history: { label: "Not enough history yet", tone: "neutral" },
};

/** `values` keys ("filings_12_months") as a readable label ("Filings 12 months"). */
export function humanizeKey(key: string): string {
  const text = key.replace(/_/g, " ").trim();
  return capitalize(text);
}
