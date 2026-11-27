import { getApiErrorCode, getApiErrorMessage, httpStatusOf } from "@/shared/lib";

/**
 * The 409s a charge that is (or becomes) a pay decision answers with
 * (handoff 12 §4 and §7) — approving a decision on Safety › Pay decisions, or
 * "Send to payroll" on a claim. Each names its fix:
 *
 * - `override` — not at fault / fault undecided / coverage unknown / above the
 *   deductible cap / no company cost yet: an `override_reason` (10+ characters)
 *   pushes it through (Send to payroll only);
 * - `lease` — the lease charge-back list isn't in Rooler yet: `lease_lists_charge`;
 * - `minimum_wage` — the week would drop below minimum wage: `minimum_wage_reason`;
 * - `lease_not_listed` — the loaded lease doesn't list the charge: a hard stop;
 * - `held` — a dispute opened, the decision moved to On hold: a hard stop.
 */
export type ChargeConflictKind =
  "override" | "lease" | "minimum_wage" | "lease_not_listed" | "held";

/** The kinds a form answers with an input and a retry. */
export type ChargeRetryKind = Extract<ChargeConflictKind, "override" | "lease" | "minimum_wage">;

const CODE_KIND: Record<string, ChargeConflictKind> = {
  override_allowed: "override",
  lease_list_missing: "lease",
  below_minimum_wage: "minimum_wage",
  lease_charge_not_listed: "lease_not_listed",
  on_hold: "held",
  pay_decision_held: "held",
};

/** Curly apostrophes → straight, lower case: the sentences are matched, not their typography. */
const normalize = (text: string): string => text.replace(/[‘’ʼ]/g, "'").toLowerCase();

/** Parts of the backend's sentences (already normalised), most specific first. */
const TEXT_KIND: readonly (readonly [string, ChargeConflictKind])[] = [
  ["lease charge-back list isn't in rooler yet", "lease"],
  ["below minimum wage", "minimum_wage"],
  ["lease doesn't list", "lease_not_listed"],
  ["is being disputed", "held"],
  // The five refusals `override_reason` pushes through. "This claim isn't in
  // an incident file yet…" has no override — left out on purpose.
  ["this incident is marked not at fault", "override"],
  ["fault isn't decided for this incident", "override"],
  ["rooler doesn't know this claim's coverage", "override"],
  ["it can't be more than $", "override"],
  ["there's no company cost on this coverage yet", "override"],
];

/** A refusal's sentence → its kind (the fallback when the backend sends no `code`). */
export const chargeConflictKindOfMessage = (message: string): ChargeConflictKind | null => {
  const text = normalize(message);
  return TEXT_KIND.find(([part]) => text.includes(part))?.[1] ?? null;
};

/**
 * A 409's kind: the backend's `detail.code` when it sends one, else its
 * sentence. `null` for anything else (another status, an unknown 409).
 */
export const chargeConflictKind = (error: unknown): ChargeConflictKind | null => {
  if (httpStatusOf(error) !== 409) return null;
  const code = getApiErrorCode(error);
  if (code && CODE_KIND[code]) return CODE_KIND[code];
  return chargeConflictKindOfMessage(getApiErrorMessage(error, ""));
};

/** The kinds that come with a retry input, else null. */
export const chargeRetryKindOf = (kind: ChargeConflictKind | null): ChargeRetryKind | null =>
  kind === "override" || kind === "lease" || kind === "minimum_wage" ? kind : null;
