import {
  chargeConflictKind,
  chargeConflictKindOfMessage,
  chargeRetryKindOf,
  type ChargeRetryKind,
} from "@/entities/compensations/lib"; // Deep: the barrel pulls the UI into vitest graphs.
import type { ChargeCapRead, ClaimChargeCreate } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";

import { formatSignedMoney } from "./claim-labels";

/**
 * "Send to payroll" (handoff 12 §7, `POST /safety/claims/{uuid}/compensations`
 * `direction: "charge"`): which retry input a 409 calls for, so `ChargeForm`
 * can show it and resubmit with the field included — "on 409, show `detail`
 * and the matching input, and retry." The 409 is read by its `detail.code`
 * first, then its sentence (`chargeConflictKind` in `entities/compensations`).
 */
export type { ChargeRetryKind };

/** A refused charge's retry kind; null for any other failure (a hard-stop 409 included). */
export const chargeRetryKindOfError = (error: unknown): ChargeRetryKind | null =>
  chargeRetryKindOf(chargeConflictKind(error));

/** The same from the sentence alone. */
export const chargeRetryKind = (message: string): ChargeRetryKind | null =>
  chargeRetryKindOf(chargeConflictKindOfMessage(message));

/**
 * The prompts answered so far. A charge can be refused several times in a
 * row (above the cap, then the lease list, then minimum wage): every retry
 * carries EVERY answer given so far, or the backend asks the first one again.
 */
export interface ChargeRetryAnswers {
  /** The kinds the backend has asked for, in order, each with its sentence. */
  asked: readonly { kind: ChargeRetryKind; message: string }[];
  override_reason: string;
  lease_lists_charge: boolean;
  minimum_wage_reason: string;
}

export const NO_CHARGE_RETRY_ANSWERS: ChargeRetryAnswers = {
  asked: [],
  override_reason: "",
  lease_lists_charge: false,
  minimum_wage_reason: "",
};

const RETRY_REASON_MIN = 10;

/** Record (or refresh the sentence of) a prompt the backend just asked for. */
export const withAsked = (
  answers: ChargeRetryAnswers,
  kind: ChargeRetryKind,
  message: string,
): ChargeRetryAnswers => ({
  ...answers,
  asked: [...answers.asked.filter((entry) => entry.kind !== kind), { kind, message }],
});

/** The first unanswered prompt's message, or null when every asked one is answered. */
export const unansweredRetry = (answers: ChargeRetryAnswers): string | null => {
  for (const { kind } of answers.asked) {
    if (kind === "override" && answers.override_reason.trim().length < RETRY_REASON_MIN) {
      return "Say why you're sending it anyway in at least 10 characters.";
    }
    if (kind === "lease" && !answers.lease_lists_charge) {
      return "Confirm the signed lease lists this charge.";
    }
    if (kind === "minimum_wage" && answers.minimum_wage_reason.trim().length < RETRY_REASON_MIN) {
      return "Say why you're approving it below minimum wage in at least 10 characters.";
    }
  }
  return null;
};

/** The body with every answered prompt's field. */
export const withRetryAnswers = (
  body: ClaimChargeCreate,
  answers: ChargeRetryAnswers,
): ClaimChargeCreate => {
  const next: ClaimChargeCreate = { ...body };
  const kinds = new Set(answers.asked.map((entry) => entry.kind));
  if (kinds.has("override") && answers.override_reason.trim()) {
    next.override_reason = answers.override_reason.trim();
  }
  if (kinds.has("lease") && answers.lease_lists_charge) next.lease_lists_charge = true;
  if (kinds.has("minimum_wage") && answers.minimum_wage_reason.trim()) {
    next.minimum_wage_reason = answers.minimum_wage_reason.trim();
  }
  return next;
};

/** The 409 text of a charge on an incident marked not at fault. */
export const NOT_AT_FAULT_REASON = "This incident is marked not at fault.";

const num = (value: number | string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/**
 * Nothing to charge: the backend lets a charge through (`blocked_reason`
 * null) but the cap is $0 because the company isn't out of pocket — money in
 * is at least money out (CLM-2026-0005: $5,000 out paid by our insurer, $2,000
 * in from our insurer → our cost −$2,000). A cap of $0 with a real cost (a 0%
 * pay rule) is not this case.
 */
export const nothingToCharge = (cap: ChargeCapRead | null | undefined): boolean => {
  if (!cap || cap.blocked_reason) return false;
  const limit = num(cap.cap);
  const cost = num(cap.our_cost);
  return limit !== null && limit <= 0 && cost !== null && cost <= 0;
};

/** The charge form's line when there is nothing to charge (null otherwise). */
export const nothingToChargeLine = (cap: ChargeCapRead | null | undefined): string | null => {
  if (!nothingToCharge(cap)) return null;
  const cost = num(cap!.our_cost) ?? 0;
  return `Nothing to charge: the company isn't out of pocket on this claim (our cost ${formatSignedMoney(cost)}). Check the payments.`;
};

/** Money in above money out: shown as a warning, never as a plain negative cost. */
export const NEGATIVE_COST_LINE = "Money in is more than money out";

/**
 * "Our cost so far" from `charge_cap`: a plain line, or a warning when it is
 * negative ("Money in is more than money out: our cost so far −$2,000.00.").
 * Null until the cost is known.
 */
export const chargeCostLine = (
  cap: ChargeCapRead | null | undefined,
): { text: string; warn: boolean } | null => {
  const cost = num(cap?.our_cost);
  if (cost === null) return null;
  if (cost < 0) {
    return {
      text: `${NEGATIVE_COST_LINE}: our cost so far ${formatSignedMoney(cost)}.`,
      warn: true,
    };
  }
  return { text: `Our cost so far: ${formatMoney(cost)}.`, warn: false };
};

/** The driver's share when money in is more than money out. */
export const NEGATIVE_COST_SHARE_LINE = "None: money in is more than money out";

/**
 * Fault and coverage's "Driver's share" from `charge_cap` (which every claim
 * write refreshes): "None: money in is more than money out" when our cost is
 * negative — the backend's line still reads "Proposed once the claim has a
 * cost" then — else the backend's `share_line`. Null when the cap has none.
 */
export const chargeCapShareLine = (cap: ChargeCapRead | null | undefined): string | null => {
  if (!cap) return null;
  const cost = num(cap.our_cost);
  if (cost !== null && cost < 0 && cap.blocked_reason !== NOT_AT_FAULT_REASON) {
    return NEGATIVE_COST_SHARE_LINE;
  }
  return cap.share_line?.trim() || null;
};

/**
 * The charge form's limit line from the claim's `charge_cap` (FRONTEND-320,
 * handoff 30): "Most you can charge: $1,840.00 (our cost up to the $2,500.00
 * deductible, 100% at fault)" — what's left, with "after $340.00 already
 * charged" once something was. Null until the cap is known, and when there is
 * nothing to charge (`nothingToChargeLine` says why).
 */
export const chargeCapRule = (cap: ChargeCapRead | null | undefined): string | null => {
  if (!cap || nothingToCharge(cap)) return null;
  const limit = num(cap.cap);
  if (limit === null) return null;
  const charged = num(cap.charged) ?? 0;
  const left = num(cap.left) ?? Math.max(limit - charged, 0);
  const coverage = cap.coverage_label ?? "coverage";
  const parts = [
    cap.cap_kind === "fixed"
      ? `the fixed cap on ${coverage} charges`
      : `our cost up to the ${formatMoney(cap.deductible ?? null)} deductible`,
  ];
  const percent = num(cap.fault_percent);
  if (percent !== null) parts.push(`${percent}% at fault`);
  if (charged > 0) parts.push(`after ${formatMoney(charged)} already charged`);
  return `Most you can charge: ${formatMoney(charged > 0 ? left : limit)} (${parts.join(", ")})`;
};

/**
 * The amber line a charge of `amount` gets, or null when it goes through:
 * the fault first, then the backend's other block (no file, no coverage…),
 * then an amount above what's left of the cap. A charge with a line needs
 * "Why charge anyway" (`override_reason`).
 */
export const chargeCapWarning = (
  cap: ChargeCapRead | null | undefined,
  amount: number,
): string | null => {
  if (!cap) return null;
  if (cap.blocked_reason) {
    // By the reason, not `fault`: with no incident file `fault` reads
    // "undetermined" while the reason is the missing file.
    if (cap.blocked_reason === NOT_AT_FAULT_REASON) return cap.blocked_reason;
    if (cap.blocked_reason === "Fault isn't decided for this incident.")
      return "Fault isn't decided yet.";
    return cap.blocked_reason;
  }
  const left = cap.left ?? null;
  if (left === null || !Number.isFinite(amount) || amount <= left) return null;
  const coverage = cap.coverage_label ?? "coverage";
  const tail =
    cap.cap_kind === "fixed"
      ? `the fixed cap on ${coverage} charges for this contract type.`
      : `our cost on this claim, up to the ${coverage} deductible (${formatMoney(cap.deductible ?? null)}).`;
  return `It can't be more than ${formatMoney(left)}: ${tail}`;
};

/** The error when a charge with an amber line has no reason. */
export const chargeReasonMissing = (line: string): string =>
  `${line} Give a reason to charge anyway.`;
