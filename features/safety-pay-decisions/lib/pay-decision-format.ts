import type {
  PayDecisionApprove,
  PayDecisionRead,
  PayDecisionReadComputationItem,
  PayDecisionReverse,
} from "@/shared/api/generated/models";
// Deep import: the barrel pulls the compensations UI into vitest graphs.
import { chargeConflictKind } from "@/entities/compensations/lib";
import { formatDate, formatMoney, titleCase } from "@/shared/lib/format";
import type { PayDecisionApproveFormValues, PayDecisionReverseFormValues } from "@/shared/schemas";

/** The URL search param that opens a decision in the dialog (`?decision=<uuid>`). */
export const PAY_DECISION_PARAM = "decision";
/** The queue's tab (`?tab=all`; absent = "To decide"). */
export const PAY_DECISION_TAB_PARAM = "tab";

export type PayDecisionTab = "to_decide" | "all";

export const PAY_DECISION_TABS: { value: PayDecisionTab; label: string }[] = [
  { value: "to_decide", label: "To decide" },
  { value: "all", label: "All" },
];

export const payDecisionTabFromParam = (value: string | null): PayDecisionTab =>
  value === "all" ? "all" : "to_decide";

/** The open statuses — the "To decide" tab (`filter=status:in:proposed,needs_review,held`). */
export const TO_DECIDE_STATUSES = ["proposed", "needs_review", "held"] as const;

/**
 * The list's `filters` JSON with the tab's constraint folded in. On "To decide"
 * `status` is limited to the open statuses; a `status.$in` the person picked in
 * the filter panel narrows it further (the intersection), other operators on
 * `status` stay as they are.
 */
export const withTabFilter = (
  filters: string | undefined,
  tab: PayDecisionTab,
): string | undefined => {
  if (tab === "all") return filters;
  let parsed: Record<string, Record<string, unknown>> = {};
  if (filters) {
    try {
      const value: unknown = JSON.parse(filters);
      if (value && typeof value === "object" && !Array.isArray(value)) {
        parsed = value as Record<string, Record<string, unknown>>;
      }
    } catch {
      // `rulesToFiltersParam` always writes JSON; anything else is dropped.
      parsed = {};
    }
  }
  const status = { ...(parsed.status ?? {}) };
  const picked = Array.isArray(status.$in) ? (status.$in as unknown[]).map(String) : null;
  const open: string[] = [...TO_DECIDE_STATUSES];
  status.$in = picked ? open.filter((value) => picked.includes(value)) : open;
  return JSON.stringify({ ...parsed, status });
};

/** "$25.00", or "$25.00 charge" for money taken from the driver. */
export const formatDecisionMoney = (
  amount: string | null | undefined,
  direction: PayDecisionRead["direction"],
): string => {
  const money = formatMoney(amount);
  if (money === "—") return money;
  return direction === "charge" ? `${money} charge` : money;
};

/** The approved amount when it differs from the computed one, else null. */
export const approvedDiffers = (decision: PayDecisionRead): boolean => {
  if (decision.approved_amount === null || decision.approved_amount === undefined) return false;
  return Number(decision.approved_amount) !== Number(decision.computed_amount);
};

/** "Jane Doe · Oct 21, 2026, 02:30 PM", or null when nobody has decided yet. */
export const decidedLine = (
  decision: Pick<PayDecisionRead, "decided_by" | "decided_at">,
  formatAt: (value: string) => string,
): string | null => {
  const parts = [
    decision.decided_by?.full_name ?? null,
    decision.decided_at ? formatAt(decision.decided_at) : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
};

/** The dot colour of a decision's status (CSS variables from `globals.css`). */
export const payDecisionStatusColor = (status: string): string => {
  switch (status) {
    case "proposed":
      return "var(--accent-blue)";
    case "needs_review":
    case "held":
      return "var(--accent-orange)";
    case "approved":
      return "var(--accent-green)";
    case "reversed":
      return "var(--accent-violet)";
    default:
      // waived, superseded and anything new.
      return "var(--label-tertiary)";
  }
};

const CONTRACT_TYPE_LABEL: Record<string, string> = {
  company_cpm: "Company — CPM",
  company_percentage: "Company — percentage",
  lease_operator: "Lease operator",
  lease_owner: "Lease owner",
  owner_operator: "Owner-operator",
};

export const contractTypeLabel = (value: string | null | undefined): string | null =>
  value ? (CONTRACT_TYPE_LABEL[value] ?? titleCase(value)) : null;

/**
 * `coverage_kind` (damage_share decisions) in the claim page's words —
 * kept the same as `COVERAGE_KIND_LABELS` in `safety-claim-detail/lib/claim-labels.ts`
 * (a feature can't import another; the five kinds are the backend's enum).
 */
const COVERAGE_KIND_LABEL: Record<string, string> = {
  auto_liability: "Auto liability",
  physical_damage_truck: "Physical damage (truck)",
  physical_damage_trailer: "Physical damage (trailer)",
  cargo: "Cargo",
  trailer_interchange: "Trailer interchange",
};

export const coverageKindLabel = (value: string | null | undefined): string | null =>
  value ? (COVERAGE_KIND_LABEL[value] ?? titleCase(value)) : null;

const COMPENSATION_TABLE_LABEL: Record<string, string> = {
  charge_line: "A charge on the driver's next settlement",
  pay_line: "A pay line on the driver's next settlement",
  balance: "An installment plan on the driver's balance",
  bill_deduction: "A deduction on the vendor's bill",
  bill_line_item: "A line on the vendor's bill",
};

export const compensationLabel = (table: string | null | undefined): string | null =>
  table ? (COMPENSATION_TABLE_LABEL[table] ?? titleCase(table)) : null;

/**
 * One `computation` row, read defensively (the model types it as a free dict
 * — `PayDecisionReadComputationItem` has no richer shape yet). Covers the
 * ladder's rows (behavior/step/…) and S1's inspection violation-charge rows
 * (code/basic/severity/points/source), plus the violation charge's trailing
 * `by_basic` summary line.
 */
export interface ComputationRow {
  behavior: string | null;
  step: number | null;
  windowDays: number | null;
  contractType: string | null;
  amount: string | null;
  byContractType: boolean;
  /** Violation charge (S1): the code, its BASIC and how its points were reached. */
  code: string | null;
  basic: string | null;
  severity: number | null;
  points: number | null;
  /** rule_set | violation | not_scored | override */
  source: string | null;
  counted: boolean | null;
  notCountedReason: string | null;
  /** The trailing `by_basic` / `cap_per_inspection` summary line, not a per-violation one. */
  isSummary: boolean;
}

const text = (value: unknown): string | null =>
  typeof value === "string" && value !== ""
    ? value
    : typeof value === "number"
      ? String(value)
      : null;
const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const bool = (value: unknown): boolean | null => (typeof value === "boolean" ? value : null);

export const readComputationRow = (item: PayDecisionReadComputationItem): ComputationRow => ({
  behavior: text(item.behavior),
  step: num(item.step),
  windowDays: num(item.window_days),
  contractType: text(item.contract_type),
  amount: text(item.amount),
  byContractType: item.by_contract_type === true,
  code: text(item.code),
  basic: text(item.basic),
  severity: num(item.severity),
  points: num(item.points),
  source: text(item.source),
  counted: bool(item.counted),
  notCountedReason: text(item.not_counted_reason),
  isSummary: item.by_basic !== undefined || item.cap_per_inspection !== undefined,
});

/**
 * "Speeding · step 2 in 365 days · the amount for Company — CPM" (the
 * ladder); "393.9(a) · VM · 7 points" / "392.2-SLLS2 · not counted: …" (an
 * inspection violation charge's per-line rows); "By BASIC, capped per
 * inspection" for the trailing summary line.
 */
export const computationLine = (row: ComputationRow): string => {
  if (row.code !== null) {
    if (row.source === "override") return `${row.code} · a flat amount`;
    if (row.counted === false) {
      return row.notCountedReason
        ? `${row.code} · ${row.notCountedReason}`
        : `${row.code} · not counted`;
    }
    const parts = [row.code];
    if (row.basic) parts.push(row.basic);
    if (row.points !== null) parts.push(`${row.points} point${row.points === 1 ? "" : "s"}`);
    else if (row.severity !== null) parts.push(`severity ${row.severity}`);
    return parts.join(" · ");
  }
  if (row.isSummary) return "By BASIC, capped per inspection";

  const parts: string[] = [];
  if (row.behavior) parts.push(titleCase(row.behavior));
  if (row.step !== null) {
    parts.push(
      row.windowDays !== null ? `step ${row.step} in ${row.windowDays} days` : `step ${row.step}`,
    );
  }
  const contract = contractTypeLabel(row.contractType);
  parts.push(
    row.byContractType && contract
      ? `the amount for ${contract}`
      : contract
        ? `the ladder's amount (${contract})`
        : "the ladder's amount",
  );
  return parts.join(" · ");
};

/** A person in a check: a name string, or `{full_name}` / `{name}`. */
const personName = (value: unknown): string | null => {
  if (typeof value === "string") return value || null;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return text(record.full_name) ?? text(record.name);
  }
  return null;
};

interface CheckRecord {
  state: string | null;
  message: string | null;
  financialType: string | null;
  reason: string | null;
  /** Who confirmed / approved it, when the check names them. */
  by: string | null;
  /** When it was confirmed / approved. */
  at: string | null;
}

/** One of `checks.lease` / `checks.minimum_wage`, read defensively (`checks` is a free dict). */
const readCheck = (value: unknown): CheckRecord | null => {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  return {
    state: text(record.state),
    message: text(record.message),
    financialType: text(record.financial_type),
    reason: text(record.reason),
    by:
      text(record.confirmed_by_name) ??
      text(record.approved_by_name) ??
      personName(record.confirmed_by) ??
      personName(record.approved_by) ??
      personName(record.by),
    at: text(record.confirmed_at) ?? text(record.approved_at) ?? text(record.at),
  };
};

type CheckedDecision = Pick<PayDecisionRead, "checks" | "decided_by" | "decided_at">;

/** "by Dana Ruiz on Nov 01, 2026" — the check's own who/when, else the decision's approver. */
const byOn = (check: CheckRecord, decision: CheckedDecision): string => {
  const who = check.by ?? decision.decided_by?.full_name ?? null;
  const when = check.at ?? decision.decided_at ?? null;
  return [who ? `by ${who}` : null, when ? `on ${formatDate(when)}` : null]
    .filter(Boolean)
    .join(" ");
};

/**
 * The lease check's line (shown under its own "Lease checked" label —
 * handoff 12 §4.1's "Lease checked: confirmed by Dana Ruiz on Nov 1"):
 * "Confirmed by Dana Ruiz on Nov 01, 2026" (the approver is the decision's
 * `decided_by` when the check carries only a user id) / "Inspection violation
 * charge is on the lease's charge-back list" — null without `checks.lease`.
 */
export const leaseCheckLine = (decision: CheckedDecision): string | null => {
  const lease = readCheck(decision.checks?.lease);
  if (!lease) return null;
  if (lease.state === "confirmed_by_approver") {
    const tail = byOn(lease, decision);
    return tail ? `Confirmed ${tail}` : "Confirmed by the approver";
  }
  if (lease.state === "listed") {
    return lease.financialType
      ? `${lease.financialType} is on the lease's charge-back list`
      : "On the lease's charge-back list";
  }
  return lease.message;
};

/**
 * The minimum-wage check's line (shown under its own "Minimum wage" label,
 * handoff 12 §4.1): `below_approved` always says why, who and when (with the
 * backend's message before it when there is one); `not_checked` and anything
 * else is the backend's `message` verbatim — null without `checks.minimum_wage`.
 */
export const minimumWageCheckLine = (decision: CheckedDecision): string | null => {
  const wage = readCheck(decision.checks?.minimum_wage);
  if (!wage) return null;
  if (wage.state === "below_approved") {
    const tail = byOn(wage, decision);
    const approved = `Approved below minimum wage${tail ? ` ${tail}` : ""}${
      wage.reason ? `: “${wage.reason}”` : "."
    }`;
    return wage.message ? `${wage.message}\n${approved}` : approved;
  }
  if (wage.message) return wage.message;
  if (wage.state === "ok") return "No issue.";
  return null;
};

/** "One deduction" / "6 installments"; null before a decision is approved. */
export const modeLabel = (
  mode: string | null | undefined,
  totalInstallments: number | null | undefined,
): string | null => {
  if (mode === "installments") {
    return totalInstallments ? `${totalInstallments} installments` : "Installments";
  }
  if (mode === "one_time") return "One deduction";
  return mode ? titleCase(mode) : null;
};

/**
 * The approve form → `PayDecisionApprove`. Charges only send a mode / vendor.
 * `bearer: "driver"` goes out only when the decision has a preselected vendor
 * (an owner-operator's business) and the form was switched back to the
 * driver; picking another business (`vendor_uuid`) always wins over it. The
 * 409 retry fields (`lease_lists_charge`, `minimum_wage_reason`) ride along
 * once the matching prompt has been answered.
 */
export const toApproveBody = (
  values: PayDecisionApproveFormValues,
  decision: Pick<PayDecisionRead, "direction" | "vendor">,
): PayDecisionApprove => {
  const body: PayDecisionApprove = {};
  if (values.amount_choice === "other") {
    body.amount = values.amount.trim();
    body.reason = values.reason.trim();
  }
  if (decision.direction === "charge") {
    body.mode = values.mode;
    if (values.mode === "installments") {
      body.total_installments = Number(values.total_installments.trim());
    }
    if (values.vendor_uuid) {
      body.vendor_uuid = values.vendor_uuid;
    } else if (decision.vendor && values.bearer === "driver") {
      body.bearer = "driver";
    }
  }
  if (values.lease_lists_charge) body.lease_lists_charge = true;
  if (values.minimum_wage_reason.trim()) {
    body.minimum_wage_reason = values.minimum_wage_reason.trim();
  }
  return body;
};

/**
 * The two 409s approve can answer with another input (handoff 12 §4): the
 * lease charge-back list not being in Rooler yet, and a charge that would take
 * a company driver's week below minimum wage. Read by `detail.code` first,
 * then by the sentence (`chargeConflictKind`). Any other 409 (the lease not
 * listing the charge, the dispute hold) is a plain failure.
 */
export const isLeaseListConflict = (error: unknown): boolean =>
  chargeConflictKind(error) === "lease";

export const isMinimumWageConflict = (error: unknown): boolean =>
  chargeConflictKind(error) === "minimum_wage";

/** The dispute hold: the decision moved to On hold (handoff 12 §4). */
export const isHeldConflict = (error: unknown): boolean => chargeConflictKind(error) === "held";

/** Lease and owner-operator contracts: the lease check applies (handoff 12 §4). */
const LEASE_CONTRACT_TYPES = new Set(["lease_operator", "lease_owner", "owner_operator"]);

/**
 * Whether the approve form shows the lease confirmation up front: a charge on
 * a lease / owner-operator driver whose lease check isn't already "listed" —
 * the approve call would otherwise come back with the lease 409.
 */
export const asksLeaseUpFront = (
  decision: Pick<PayDecisionRead, "direction" | "contract_type_at_event" | "checks">,
): boolean => {
  if (decision.direction !== "charge") return false;
  if (!LEASE_CONTRACT_TYPES.has(decision.contract_type_at_event ?? "")) return false;
  return readCheck(decision.checks?.lease)?.state !== "listed";
};

export const toReverseBody = (values: PayDecisionReverseFormValues): PayDecisionReverse => {
  const amount = values.amount.trim();
  return amount ? { amount, reason: values.reason.trim() } : { reason: values.reason.trim() };
};

/**
 * Which field a refused command's sentence is about, so the form can show it
 * under that field too (the toast always shows it): the amount sentences, the
 * installments one, else the reason.
 */
export const commandErrorField = <TField extends string>(
  message: string,
  fields: readonly TField[],
): TField | null => {
  const lower = message.toLowerCase();
  const pick = (field: string) => (fields as readonly string[]).includes(field);
  if (lower.includes("installment") && pick("total_installments")) {
    return "total_installments" as TField;
  }
  if (lower.includes("reason") || lower.includes("say why")) {
    return pick("reason") ? ("reason" as TField) : null;
  }
  if (lower.includes("amount") && pick("amount")) return "amount" as TField;
  return null;
};
