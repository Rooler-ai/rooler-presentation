import type { SafetyTone } from "@/entities/safety";
import type {
  ClaimDetailRead,
  ClaimPaymentRead,
  CompensationRead,
  OutcomeRead,
} from "@/shared/api/generated/models";
import { formatMoney, capitalize } from "@/shared/lib/format";

import { formatLongDate } from "./dates";

/** "driver_injury" → "Driver injury". */
export const sentenceCase = (value: string | null | undefined): string => {
  if (!value) return "";
  const text = value.replace(/_/g, " ").trim();
  return capitalize(text);
};

export const claimTypeLabel = (claimType: string | null | undefined): string =>
  sentenceCase(claimType) || "Claim";

export const isClaimClosed = (claim: Pick<ClaimDetailRead, "closed_at" | "status">): boolean =>
  Boolean(claim.closed_at) || claim.status === "closed";

export const isDriverInjury = (claim: Pick<ClaimDetailRead, "claim_type">): boolean =>
  claim.claim_type === "driver_injury";

export const isRecoveryClaim = (claim: Pick<ClaimDetailRead, "direction">): boolean =>
  claim.direction === "recovery";

/**
 * The header's status chip. A claim is only open, closed or reopened (BAC-563);
 * how it ended is its outcome, never a status.
 */
export const CLAIM_STATUS_CHIP = {
  open: { label: "Open", tone: "attention" },
  closed: { label: "Closed", tone: "success" },
  reopened: { label: "Reopened", tone: "warning" },
} as const satisfies Record<string, { label: string; tone: SafetyTone }>;

export const claimStatusChip = (claim: Pick<ClaimDetailRead, "closed_at" | "status">) => {
  if (isClaimClosed(claim)) return CLAIM_STATUS_CHIP.closed;
  return claim.status === "reopened" ? CLAIM_STATUS_CHIP.reopened : CLAIM_STATUS_CHIP.open;
};

/** The claimant's name: the first `claimant` party (its name, else its organization). */
export const claimantName = (claim: ClaimDetailRead): string | null => {
  const party = claim.parties?.find((p) => p.role === "claimant");
  return party?.name || party?.organization || null;
};

/** A money figure with the true minus: "−$12.50". */
export const formatSignedMoney = (value: string | number | null | undefined): string => {
  const n = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(n)) return "—";
  return n < 0 ? `−${formatMoney(Math.abs(n))}` : formatMoney(n);
};

// ── Stakeholders ───────────────────────────────────────────────────────────

/** The role table (labels, tones, hints, initials) is the Safety entity's. */
export { partyInitials, partyRoleLabel, partyRoleTone } from "@/entities/safety/model/party-roles";

/**
 * The "Add a person" role select, in the mockup's order (+ the backend's extra
 * roles) — without `driver` and `file_owner`, which the claim page derives.
 */
export const PARTY_ROLE_OPTIONS = [
  "adjuster",
  "attorney",
  "other_party",
  "witness",
  "tow",
  "repair_shop",
  "police",
  "insurer",
  "salvage_buyer",
  "claimant",
  "medical_provider",
  "other",
] as const;

// ── Activity ───────────────────────────────────────────────────────────────

export type ActivityGroup = "all" | "calls_emails" | "documents" | "payments" | "stages";

/** Types a person logged — the only ones DELETE accepts (Rooler's own entries stay). */
export const REMOVABLE_ACTIVITY_TYPES = new Set(["call", "email", "note", "document", "follow_up"]);

/** `Written just now from {n} activity entries and {m} document names. Check it before relying on it.` */
export const aiSummaryFooter = (sources: Record<string, number> | undefined): string => {
  const activities = sources?.activities ?? 0;
  const documents = sources?.documents ?? 0;
  const entries = `${activities} activity ${activities === 1 ? "entry" : "entries"}`;
  const docs = documents ? ` and ${documents} document ${documents === 1 ? "name" : "names"}` : "";
  return `Written just now from ${entries}${docs}. Check it before relying on it.`;
};

// ── Payments, charges, outcome ─────────────────────────────────────────────

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  ach: "ACH",
  check: "Check",
  wire: "Wire",
  card: "Card",
};

export const PAYMENT_IN_KIND_LABELS: Record<string, string> = {
  our_insurer: "Our insurer",
  other_insurer: "Another party’s insurer",
  salvage: "Salvage sale",
  other: "Other",
};

/** The tail a payment our insurer made straight to the other side carries (handoff 12 §7). */
export const PAID_BY_OUR_INSURER = "paid by our insurer";

/**
 * `{$} to {payee} · {Method} · {date}` (out, `· paid by our insurer` when it
 * wasn't company money) / `{$} from {from} · {date}` (in).
 */
export const paymentSummary = (payment: ClaimPaymentRead): string => {
  const amount = formatMoney(payment.amount);
  const date = formatLongDate(payment.paid_on);
  if (payment.direction === "out") {
    const method = payment.method
      ? (PAYMENT_METHOD_LABELS[payment.method] ?? payment.method)
      : null;
    const insurer = payment.paid_by_our_insurer ? PAID_BY_OUR_INSURER : null;
    return [`${amount} to ${payment.counterparty}`, method, date, insurer]
      .filter(Boolean)
      .join(" · ");
  }
  return [`${amount} from ${payment.counterparty}`, date].filter(Boolean).join(" · ");
};

/**
 * A claim against us (a third party claims from the company): the money
 * cards' `against_us` kind, else what the backend's kind rule gives — not a
 * driver injury, a recovery or our own loss.
 */
export const isAgainstUsClaim = (
  claim: Pick<ClaimDetailRead, "money_cards" | "claim_type" | "direction">,
): boolean => {
  const kind = claim.money_cards?.kind;
  if (kind) return kind === "against_us";
  return (
    claim.claim_type !== "driver_injury" &&
    claim.direction !== "recovery" &&
    claim.direction !== "own"
  );
};

/** The confirm line before money in from our insurer on a claim against us. */
export const OUR_INSURER_MONEY_IN_CONFIRM =
  "Our insurer normally pays the claimant directly. Record money in from them only if you paid the claimant first.";

/**
 * Money in from our insurer on a claim against us, with no payment out of
 * company money (only our insurer's own payments, or none), is almost always
 * a mistake: our insurer pays the claimant, not us. Asked once per form — not
 * again when the payment already came from our insurer (an edit of it).
 */
export const asksBeforeOurInsurerMoneyIn = (
  claim: Pick<ClaimDetailRead, "money_cards" | "claim_type" | "direction" | "payments">,
  counterpartyKind: string | null | undefined,
  previousKind: string | null | undefined = null,
): boolean => {
  if (counterpartyKind !== "our_insurer" || previousKind === "our_insurer") return false;
  if (!isAgainstUsClaim(claim)) return false;
  return !(claim.payments ?? []).some((p) => p.direction === "out" && !p.paid_by_our_insurer);
};

/** `{$} over {n} payrolls` / `{$} on the next payroll`. */
export const chargeSummary = (charge: CompensationRead): string => {
  const amount = formatMoney(charge.amount);
  return charge.mode === "installments" && charge.installments_total
    ? `${amount} over ${charge.installments_total} payrolls`
    : `${amount} on the next payroll`;
};

/** `{label} · release signed` / `{label} · no release yet`. */
export const outcomeSummary = (outcome: OutcomeRead): string =>
  `${outcome.label} · ${outcome.release_signed ? "release signed" : "no release yet"}`;

export const OUTCOME_OPTIONS = [
  { value: "paid_in_full", label: "Paid in full" },
  { value: "partial", label: "Partial payment" },
  { value: "denied", label: "Denied" },
  { value: "withdrawn", label: "Withdrawn" },
] as const;

/** Every outcome's label, `nothing_recovered` (a recovery claim's) included — "Closes as {label}". */
export const outcomeLabel = (result: string | null | undefined): string => {
  if (!result) return "";
  if (result === "nothing_recovered") return "Nothing recovered";
  return OUTCOME_OPTIONS.find((o) => o.value === result)?.label ?? sentenceCase(result);
};

// ── Letters, cargo, insurance ──────────────────────────────────────────────

export const LETTER_KIND_LABELS: Record<string, string> = {
  acknowledgment: "Acknowledgment letter",
  status: "Status letter",
  recovery_demand: "Recovery demand",
  decline: "Decline letter",
  offer: "Offer letter",
};

export const CARGO_CHIP: Record<string, { label: string; tone: SafetyTone }> = {
  on_time: { label: "On time", tone: "success" },
  due_soon: { label: "Due soon", tone: "warning" },
  late: { label: "Late", tone: "danger" },
};

export const ruleLevelTone = (level: string): SafetyTone =>
  level === "ok" ? "success" : level === "warn" ? "warning" : "neutral";

export const POLICY_KIND_LABELS: Record<string, string> = {
  auto_liability: "Auto liability",
  cargo: "Cargo policy",
  physical_damage: "Physical damage",
  occupational_accident: "Occupational accident",
  workers_comp: "Workers’ comp",
  other: "Other policy",
};

export const policyKindLabel = (kind: string): string =>
  POLICY_KIND_LABELS[kind] ?? sentenceCase(kind);

/** Part 3 S3: which coverage a matter is, for the driver's-share split by coverage. */
export const COVERAGE_KIND_LABELS: Record<string, string> = {
  auto_liability: "Auto liability",
  physical_damage_truck: "Physical damage (truck)",
  physical_damage_trailer: "Physical damage (trailer)",
  cargo: "Cargo",
  trailer_interchange: "Trailer interchange",
};

export const coverageKindLabel = (kind: string | null | undefined): string | null =>
  kind ? (COVERAGE_KIND_LABELS[kind] ?? sentenceCase(kind)) : null;

/** `Deductible $2,500. This claim is below it, so we pay it directly.` */
export const deductibleLine = (
  deductible: string | null | undefined,
  belowDeductible: boolean | null | undefined,
): string | null => {
  if (!deductible) return null;
  const head = `Deductible ${formatMoney(deductible)}.`;
  if (belowDeductible === true) return `${head} This claim is below it, so we pay it directly.`;
  if (belowDeductible === false) return `${head} This claim is above it.`;
  return head;
};

export const DECISION_LABELS: Record<string, string> = {
  pay: "Pay in full",
  decline: "Decline",
  offer: "Firm offer",
};

export const WRITTEN_CLAIM_CHECKS = [
  { key: "identifies_shipment", label: "Names the shipment" },
  { key: "asserts_liability", label: "Says we are liable" },
  { key: "amount_requested", label: "Asks for an amount" },
] as const;

export const INJURY_COVERAGE_LABELS: Record<string, string> = {
  workers_comp: "Workers’ comp",
  occupational_accident: "Occupational accident",
  none: "None",
  unknown: "Not known",
};
