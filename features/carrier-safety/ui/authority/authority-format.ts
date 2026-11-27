/**
 * Pure helpers for the Authority / Insurance / Associations sections (handoff
 * §4, §5, §6, §11). Null-safe like `lib/format`: what FMCSA didn't say stays
 * "—" upstream of these, never "No" or "$0".
 */

import type {
  AssociationStrength,
  CarrierAddress,
  CarrierAssociation,
  CarrierProfileResponse,
  InsurancePolicyStatus,
  LniSource,
} from "@/shared/api/generated/models";

type Maybe<T> = T | null | undefined;

/** The visual weight of a row: red (revoked / ended badly), green (granted / restored), neutral. */
export type EventTone = "negative" | "positive" | "neutral";

// --- dates ---------------------------------------------------------------

const ISO_DAY = /^(\d{4}-\d{2}-\d{2})/;

/** Today's LOCAL calendar day as `YYYY-MM-DD` (a bare FMCSA date is not UTC midnight). */
export function localToday(now: Date = new Date()): string {
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
}

/** `true` when the bare date lies after `today` (both compared as `YYYY-MM-DD` strings). */
export function isFutureDate(value: Maybe<string>, today: string = localToday()): boolean {
  const day = value ? ISO_DAY.exec(value)?.[1] : undefined;
  return day !== undefined && day > today;
}

// --- §4 authority history ------------------------------------------------

/**
 * Tone of an authority `action`. "Discontinued Revocation" / "Revocation
 * Discontinued" lift a revocation, so the restoring words are checked first.
 */
export function authorityActionTone(action: Maybe<string>): EventTone {
  const text = action?.toLowerCase() ?? "";
  if (!text) return "neutral";
  if (/discontinu|reinstat|grant|dismiss|rescind|approv/.test(text)) return "positive";
  if (/revo|suspen|withdr|denied/.test(text)) return "negative";
  return "neutral";
}

/** Tone of a Motus `status` chip (Active / Inactive / Pending / Withdrawn). */
export function authorityStatusTone(status: Maybe<string>): EventTone {
  const text = status?.toLowerCase() ?? "";
  if (text === "active") return "positive";
  if (text === "inactive" || text === "withdrawn") return "negative";
  return "neutral";
}

const LNI_SOURCE_LABELS: Record<LniSource, string> = {
  legacy_lni: "Legacy L&I",
  motus: "Motus",
};

/** `legacy_lni` = FMCSA's old system (to May 2026), `motus` = the new one. */
export function lniSourceLabel(source: Maybe<string>): string | null {
  if (!source) return null;
  return LNI_SOURCE_LABELS[source as LniSource] ?? source;
}

/** `"MC136818"` → "MC 136818"; anything else passes through. */
export function formatDocket(docket: Maybe<string>): string | null {
  const text = docket?.trim();
  if (!text) return null;
  const [, prefix, number] = /^([A-Za-z]+)-?0*(\d+)$/.exec(text) ?? [];
  return prefix && number ? `${prefix.toUpperCase()} ${number}` : text;
}

// --- §6 process agent ------------------------------------------------------

/**
 * Whether the carrier needs a BOC-3 on file: authorised for hire (an "AUTHORIZED
 * FOR HIRE" classification or an MC docket). `EXEMPT FOR HIRE` needs no
 * authority; `null` = the profile isn't known, so no warning.
 */
export function isForHireCarrier(profile: CarrierProfileResponse | null): boolean | null {
  if (!profile) return null;
  const { classifications, mc_numbers, dockets } = profile.profile;
  if (classifications?.some((item) => /\bAUTHORIZED FOR HIRE\b/i.test(item))) return true;
  if (mc_numbers && mc_numbers.length > 0) return true;
  if (dockets?.some((docket) => docket.prefix.toUpperCase() === "MC")) return true;
  return false;
}

/** One line: "1059 HARRIMAN CT, WEST CHESTER, PA 19380-1330"; empty → null. */
export function formatAddressLine(address: Maybe<CarrierAddress>): string | null {
  if (!address) return null;
  const stateZip = [address.state, address.zip].filter(Boolean).join(" ");
  const parts = [address.street, address.city, stateZip]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));
  if (address.country && address.country.toUpperCase() !== "US") parts.push(address.country);
  return parts.length === 0 ? null : parts.join(", ");
}

// --- §5 insurance ----------------------------------------------------------

const INSURANCE_TYPE_LABELS: Record<string, string> = {
  BIPD: "Liability (BIPD)",
  CARGO: "Cargo",
  SURETY: "Broker bond",
  "TRUST FUND": "Trust fund",
};

/** `BIPD` → "Liability (BIPD)", `SURETY` → "Broker bond"; unknown types pass through. */
export function insuranceTypeLabel(type: Maybe<string>): string | null {
  const text = type?.trim();
  if (!text) return null;
  return INSURANCE_TYPE_LABELS[text.toUpperCase()] ?? text;
}

const POLICY_STATUS_LABELS: Record<InsurancePolicyStatus, string> = {
  active: "Active",
  pending: "Pending",
  cancellation_scheduled: "Cancellation scheduled",
  ended: "Ended",
};

export function policyStatusLabel(status: Maybe<string>): string | null {
  if (!status) return null;
  return POLICY_STATUS_LABELS[status as InsurancePolicyStatus] ?? humanize(status);
}

export function policyStatusTone(status: Maybe<string>): EventTone | "warning" {
  if (status === "active") return "positive";
  if (status === "cancellation_scheduled") return "warning";
  return "neutral";
}

/** `name_changed` → "Name changed"; blank → null. */
export function humanize(value: Maybe<string>): string | null {
  const text = value?.trim().replace(/_/g, " ");
  if (!text) return null;
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

// --- §11 associations ------------------------------------------------------

export const ASSOCIATION_KINDS = [
  "vin",
  "officer",
  "address",
  "mailing_address",
  "phone",
  "cell_phone",
  "fax",
  "email",
  "fleet_transfer",
] as const;

const ASSOCIATION_KIND_LABELS: Record<string, string> = {
  vin: "Shared VIN",
  officer: "Officer",
  address: "Address",
  mailing_address: "Mailing",
  phone: "Phone",
  cell_phone: "Mobile",
  fax: "Fax",
  email: "Email",
  fleet_transfer: "Fleet transfer",
};

export function associationKindLabel(kind: string): string {
  return ASSOCIATION_KIND_LABELS[kind] ?? humanize(kind) ?? kind;
}

/** `summary.by_kind` is loosely typed — keep only finite counts. */
export function countsByKind(byKind: Maybe<Record<string, unknown>>): Record<string, number> {
  const counts: Record<string, number> = {};
  if (!byKind) return counts;
  for (const [kind, value] of Object.entries(byKind)) {
    if (typeof value === "number" && Number.isFinite(value)) counts[kind] = value;
  }
  return counts;
}

/** `checked` is loosely typed — what was searched, as label → values (strings only). */
export function checkedValues(
  checked: Maybe<Record<string, unknown>>,
): { key: string; values: string[] }[] {
  if (!checked) return [];
  const rows: { key: string; values: string[] }[] = [];
  for (const [key, value] of Object.entries(checked)) {
    const values = (Array.isArray(value) ? value : [value]).filter(
      (item): item is string => typeof item === "string" && item.trim() !== "",
    );
    if (values.length > 0) rows.push({ key, values });
  }
  return rows;
}

/** `shared` lists identity values then VINs — the identity part alone. */
export function sharedIdentityValues(row: CarrierAssociation): string[] {
  const vins = new Set(row.shared_vins ?? []);
  return (row.shared ?? []).filter((value) => !vins.has(value));
}

/** Distinct kinds of detail the row matched on. */
export function matchedKindCount(row: CarrierAssociation): number {
  return new Set(row.matched_on).size;
}

/**
 * The chameleon pattern (§11): an inactive carrier sharing several details
 * with an active one — two or more kinds of detail, or two or more VINs (a
 * fleet that moved over). `subjectStatus` is this carrier's own status; an
 * inactive subject is not the pattern, an unknown one still is.
 */
export function isInactiveLookalike(
  row: CarrierAssociation,
  subjectStatus?: Maybe<string>,
): boolean {
  if (row.status !== "inactive" || subjectStatus === "inactive") return false;
  return matchedKindCount(row) >= 2 || (row.shared_vin_count ?? 0) >= 2;
}

export interface AssociationFilter {
  /** A `matched_on` kind, or null for all. */
  kind: string | null;
  /** Strengths to keep; empty keeps every row (incl. rows without a strength). */
  strengths: readonly AssociationStrength[];
}

export function filterAssociations(
  rows: readonly CarrierAssociation[],
  { kind, strengths }: AssociationFilter,
): CarrierAssociation[] {
  return rows.filter((row) => {
    if (kind && !row.matched_on.includes(kind)) return false;
    if (strengths.length > 0 && (!row.strength || !strengths.includes(row.strength))) return false;
    return true;
  });
}

const DIRECTION_LABELS: Record<string, string> = {
  out: "Vehicles moved to them",
  in: "Vehicles moved from them",
  both: "Vehicles moved both ways",
};

export function transferDirectionLabel(direction: Maybe<string>): string | null {
  if (!direction) return null;
  return DIRECTION_LABELS[direction] ?? humanize(direction);
}
