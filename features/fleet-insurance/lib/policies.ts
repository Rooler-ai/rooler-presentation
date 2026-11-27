/**
 * How a policy and its coverages read (handoff 17 §1). Pure. Statuses come
 * from the backend and are only labelled here, never computed.
 */
import type { PolicyRead } from "@/shared/api/generated/models";
import { formatDate, formatMoney } from "@/shared/lib/format";

import type { InsuranceTone } from "../model/types";
import { INSURANCE_LIABILITY_KINDS } from "@/shared/schemas/insurance-policy-form.schema";

export const INSURANCE_POLICIES_HREF = "/fleet/insurance?tab=policies";
export const NEW_POLICY_HREF = "/fleet/insurance/policies/new";
/** Reading a certificate of insurance (ACORD 25) into coverages. */
export const UPLOAD_CERTIFICATE_HREF = "/fleet/insurance/coverages/new";
export const policyHref = (policyUuid: string): string => `/fleet/insurance/policies/${policyUuid}`;

const POLICY_STATUS: Record<string, { label: string; tone: InsuranceTone }> = {
  active: { label: "Active", tone: "ok" },
  cancellation_pending: { label: "Cancellation pending", tone: "warn" },
  cancelled: { label: "Cancelled", tone: "bad" },
  expired: { label: "Expired", tone: "bad" },
  renewed: { label: "Renewed", tone: "muted" },
};

export const POLICY_STATUS_OPTIONS = Object.entries(POLICY_STATUS).map(([value, { label }]) => ({
  value,
  label,
}));

export const policyStatusOf = (status: string): { label: string; tone: InsuranceTone } =>
  POLICY_STATUS[status] ?? { label: status, tone: "muted" };

export const POLICY_BASIS_LABEL: Record<string, string> = {
  scheduled: "Listed units",
  reporter: "Reports usage",
};

/** "May 1, 2026 – May 1, 2027" / "From …" / "Until …" / null. */
export const policyTermText = (
  policy: Pick<PolicyRead, "effective_on" | "expires_on">,
): string | null => {
  const { effective_on: from, expires_on: to } = policy;
  if (from && to) return `${formatDate(from)} – ${formatDate(to)}`;
  if (from) return `From ${formatDate(from)}`;
  if (to) return `Until ${formatDate(to)}`;
  return null;
};

export const fmcsaCancellationText = (
  policy: Pick<PolicyRead, "fmcsa_cancellation_on">,
): string | null =>
  policy.fmcsa_cancellation_on
    ? `FMCSA shows a cancellation on ${formatDate(policy.fmcsa_cancellation_on)}`
    : null;

/** The page title: "Nirvana · NV-1". */
export const policyTitle = (policy: Pick<PolicyRead, "insurer_name" | "policy_number">): string =>
  [policy.insurer_name, policy.policy_number].filter(Boolean).join(" · ");

/** The name printed on the policy, when it isn't simply the vendor's. */
export const printedInsurerName = (
  policy: Pick<PolicyRead, "insurer" | "insurer_name">,
): string | null =>
  policy.insurer && policy.insurer.name === policy.insurer_name ? null : policy.insurer_name;

/** Kinds whose limit is stated the liability way: combined, per occurrence, or split. */
export const isLiabilityKind = (kind: string): boolean => INSURANCE_LIABILITY_KINDS.includes(kind);

const amount = (value: unknown): string | null =>
  value === null || value === undefined || value === "" ? null : formatMoney(String(value));

/** One line for the coverage's limit, whatever way it was stated. */
export const coverageLimitText = (limits: Record<string, unknown> | null | undefined): string => {
  const source = limits ?? {};
  const combined = amount(source.combined_single_limit);
  if (combined) return `${combined} combined`;
  const occurrence = amount(source.each_occurrence ?? source.each_accident);
  if (occurrence) return `${occurrence} per occurrence`;
  const plain = amount(source.limit);
  if (plain) return plain;
  const injury = amount(source.bodily_injury_per_accident);
  const damage = amount(source.property_damage);
  if (injury && damage) return `${injury} bodily injury + ${damage} property damage`;
  return "Limit not entered";
};
