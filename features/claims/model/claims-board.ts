import type { ClaimsListClaimsState } from "@/shared/api/generated/models";

/** The board's Open / Closed / All switch — always sent as `?state=` (the backend default is `all`). */
export type ClaimsBoardState = Exclude<ClaimsListClaimsState, null>;

export const CLAIMS_BOARD_STATES: ReadonlyArray<{ value: ClaimsBoardState; label: string }> = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "all", label: "All statuses" },
];

/** The toolbar's Status select writes `?state=` (the list API's own name); Open when absent. */
export const CLAIMS_BOARD_STATE_PARAM = "state";

export const isClaimsBoardState = (value: string | null): value is ClaimsBoardState =>
  CLAIMS_BOARD_STATES.some((state) => state.value === value);

/** The type select's `?type=` — in the URL, so the Status counts read it as the list does. */
export const CLAIMS_BOARD_TYPE_PARAM = "type";

/**
 * Rooler's `claim_type` values (BAC-563 #2: a fixed list of four); older
 * claims may carry free text, shown in sentence case.
 */
export const CLAIM_TYPE_LABELS: Record<string, string> = {
  auto_liability: "Auto liability",
  physical_damage: "Physical damage",
  cargo: "Cargo",
  driver_injury: "Driver injury",
};

/** "All types" sentinel of the type select — no `claim_type` filter. */
export const CLAIM_TYPE_ALL = "all";

export const CLAIM_TYPE_FILTER_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: CLAIM_TYPE_ALL, label: "All types" },
  ...Object.entries(CLAIM_TYPE_LABELS).map(([value, label]) => ({ value, label })),
];

/** The claims list's fault filter (handoff 30): `filters={"company_fault": {"$eq": …}}`. */
export const CLAIM_COMPANY_FAULT_FIELD = "company_fault";

/** Its choices, in the ticket's order; "Shared" is the backend's fourth value. */
export const CLAIM_COMPANY_FAULT_OPTIONS: { value: string; label: string }[] = [
  { value: "undetermined", label: "Not decided" },
  { value: "at_fault", label: "At fault" },
  { value: "not_at_fault", label: "Not at fault" },
  { value: "shared", label: "Shared" },
];
