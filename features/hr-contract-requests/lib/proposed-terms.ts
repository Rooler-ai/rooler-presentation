import type {
  ContractRequestRead,
  DriverTerms,
  DriverTermsContractType,
  DriverTermsRateType,
  OwnerTerms,
  OwnerTermsDriverPayBase,
} from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { CONTRACT_TYPE_LABELS, RATE_TYPE_LABELS } from "@/shared/schemas";

import { OWNER_PAY_BASE_LABELS } from "../model/labels";

/**
 * `proposed_terms` comes untyped (`{ [key: string]: unknown }`), money as
 * strings. These read it into the write shapes (`DriverTerms` / `OwnerTerms`),
 * keeping only the keys the driver or owner actually proposed — a key left out
 * means "keep the current contract's value".
 */

const CONTRACT_TYPES = [
  "company_cpm",
  "company_percentage",
  "lease_operator",
  "lease_owner",
  "owner_operator",
] as const;
const RATE_TYPES = ["cpm", "percentage"] as const;
const PAY_BASES = ["load_gross", "owner_share"] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const oneOf = <T extends string>(values: readonly T[], value: unknown): T | undefined =>
  typeof value === "string" && (values as readonly string[]).includes(value)
    ? (value as T)
    : undefined;

/** A decimal that may arrive as a string ("0.55") or a number; `undefined` otherwise. */
export const toNumber = (value: unknown): number | undefined => {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
};

/** A decimal kept as the text it was sent in (the write takes `number | string`). */
const toDecimalText = (value: unknown): string | undefined => {
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : undefined;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return value.trim();
  }
  return undefined;
};

const toIsoDay = (value: unknown): string | undefined =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : undefined;

/** A driver's proposal as `DriverTerms`: only the proposed keys; `cpm_rates` as numbers ($/mile). */
export function readDriverProposal(proposed: ContractRequestRead["proposed_terms"]): DriverTerms {
  if (!isRecord(proposed)) return {};
  const terms: DriverTerms = {};
  const contractType = oneOf(CONTRACT_TYPES, proposed.contract_type);
  if (contractType) terms.contract_type = contractType as DriverTermsContractType;
  const rateType = oneOf(RATE_TYPES, proposed.rate_type);
  if (rateType) terms.rate_type = rateType as DriverTermsRateType;
  const rateValue = toDecimalText(proposed.rate_value);
  if (rateValue !== undefined) terms.rate_value = rateValue;
  if (isRecord(proposed.cpm_rates)) {
    const rates: Record<string, number> = {};
    for (const [leg, raw] of Object.entries(proposed.cpm_rates)) {
      const rate = toNumber(raw);
      if (rate !== undefined) rates[leg] = rate;
    }
    if (Object.keys(rates).length > 0) terms.cpm_rates = rates;
  }
  const endDate = toIsoDay(proposed.contract_end_date);
  if (endDate) terms.contract_end_date = endDate;
  return terms;
}

/** An owner's proposal as `OwnerTerms`: only the proposed keys. */
export function readOwnerProposal(proposed: ContractRequestRead["proposed_terms"]): OwnerTerms {
  if (!isRecord(proposed)) return {};
  const terms: OwnerTerms = {};
  const share = toDecimalText(proposed.share_percentage);
  if (share !== undefined) terms.share_percentage = share;
  const payBase = oneOf(PAY_BASES, proposed.driver_pay_base);
  if (payBase) terms.driver_pay_base = payBase as OwnerTermsDriverPayBase;
  const endDate = toIsoDay(proposed.contract_end_date);
  if (endDate) terms.contract_end_date = endDate;
  return terms;
}

const formatPerMile = (dollars: number) => `$${dollars.toFixed(2)}/mi`;

const formatPercent = (value: number | string) => `${Number(value)}%`;

/** One line for the table's "Asked" column: what new terms were proposed. */
export function summarizeProposedTerms(
  request: Pick<ContractRequestRead, "contract_kind" | "proposed_terms">,
): string {
  const parts: string[] = [];
  if (request.contract_kind === "owner") {
    const terms = readOwnerProposal(request.proposed_terms);
    if (terms.share_percentage != null)
      parts.push(`${formatPercent(terms.share_percentage)} share`);
    if (terms.driver_pay_base)
      parts.push(`driver paid on ${OWNER_PAY_BASE_LABELS[terms.driver_pay_base].toLowerCase()}`);
    if (terms.contract_end_date) parts.push(`until ${formatDate(terms.contract_end_date)}`);
  } else {
    const terms = readDriverProposal(request.proposed_terms);
    if (terms.contract_type) parts.push(CONTRACT_TYPE_LABELS[terms.contract_type]);
    const loaded = terms.cpm_rates?.loaded;
    const deadhead = terms.cpm_rates?.deadhead;
    if (loaded !== undefined) parts.push(`${formatPerMile(loaded)} loaded`);
    if (deadhead !== undefined) parts.push(`${formatPerMile(deadhead)} deadhead`);
    if (terms.rate_value != null) {
      // `rate_value` is cents under CPM, a percent under percentage pay.
      parts.push(
        terms.rate_type === "cpm"
          ? `${Number(terms.rate_value)}¢/mi`
          : formatPercent(terms.rate_value),
      );
    } else if (terms.rate_type && loaded === undefined && deadhead === undefined) {
      parts.push(RATE_TYPE_LABELS[terms.rate_type]);
    }
    if (terms.contract_end_date) parts.push(`until ${formatDate(terms.contract_end_date)}`);
  }
  return parts.length > 0 ? parts.join(" · ") : "—";
}

/** The table's "Asked" cell: the day asked for, or the proposed terms. */
export function summarizeAsked(
  request: Pick<
    ContractRequestRead,
    "kind" | "contract_kind" | "requested_end_date" | "last_day" | "proposed_terms"
  >,
): string {
  switch (request.kind) {
    case "extension":
      return request.requested_end_date ? `End on ${formatDate(request.requested_end_date)}` : "—";
    case "termination":
      return request.last_day ? `Last day ${formatDate(request.last_day)}` : "—";
    case "new_terms":
      return summarizeProposedTerms(request);
    default:
      return "—";
  }
}
