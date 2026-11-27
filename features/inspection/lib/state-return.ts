import type { CloseOutRead } from "@/shared/api/generated/models";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";

import type { StateReturnStatus } from "../model/close-out";

/**
 * §36 after signing: does the inspecting state want the signed report back
 * (`docs/guides/fleet/02-truck-inspections-repairs.md`, "Per-state policy" and
 * "Return to state"). The close-out read carries `state_return.status`
 * (`null` until signed); this folds it — and the close-out `state` — into the
 * one view the state-return card draws.
 */

/** "TX" → "Texas"; an unknown code (a Canadian province, a typo) stays as sent; none → "the state". */
export const usStateName = (code: string | null | undefined): string => {
  const trimmed = code?.trim() ?? "";
  if (!trimmed) return "the state";
  const upper = trimmed.toUpperCase();
  const option = US_STATE_OPTIONS.find((o) => o.value === upper);
  // Labels read "Texas (TX)" — keep the name.
  return option ? option.label.replace(/\s*\([A-Z]{2}\)$/, "") : trimmed;
};

export type StateReturnView =
  /** Not signed yet (or nothing to close out) — the card isn't shown. */
  | { kind: "hidden" }
  /** The company hasn't said whether this state asks; `stateCode` null = the inspection has no state. */
  | { kind: "ask_policy"; stateCode: string | null; stateName: string; suggestedEmail: string }
  /** The state asks; `to` = where it goes by default ("" = no address yet). */
  | { kind: "to_send"; stateCode: string | null; stateName: string; to: string }
  | { kind: "sent"; stateName: string; to: string | null; returnedAt: string | null }
  | { kind: "not_requested"; stateName: string };

const KNOWN_STATUSES: readonly StateReturnStatus[] = [
  "unknown_policy",
  "not_requested",
  "to_send",
  "sent",
];

const asStatus = (status: string | null | undefined): StateReturnStatus | null =>
  KNOWN_STATUSES.includes(status as StateReturnStatus) ? (status as StateReturnStatus) : null;

/** The address a return goes to by default: the report's, then the agency's saved for the state. */
export const defaultReturnAddress = (stateReturn: CloseOutRead["state_return"]): string =>
  stateReturn?.to?.trim() || stateReturn?.agency_email?.trim() || "";

export const stateReturnView = (
  closeOut: Pick<CloseOutRead, "state" | "state_return">,
): StateReturnView => {
  const stateReturn = closeOut.state_return;
  const stateCode = stateReturn?.state_code?.trim() || null;
  const stateName = usStateName(stateCode);
  // The status is the source; the close-out state covers a status the backend hasn't filled yet.
  const status =
    asStatus(stateReturn?.status) ??
    (closeOut.state === "awaiting_policy"
      ? "unknown_policy"
      : closeOut.state === "to_send"
        ? "to_send"
        : null);

  switch (status) {
    case "unknown_policy":
      return {
        kind: "ask_policy",
        stateCode,
        stateName,
        suggestedEmail: defaultReturnAddress(stateReturn),
      };
    case "to_send":
      return { kind: "to_send", stateCode, stateName, to: defaultReturnAddress(stateReturn) };
    case "sent":
      return {
        kind: "sent",
        stateName,
        // Where it actually went — never the agency address it would go to by default.
        to: stateReturn?.to?.trim() || null,
        returnedAt: stateReturn?.returned_at ?? null,
      };
    case "not_requested":
      return { kind: "not_requested", stateName };
    default:
      return { kind: "hidden" };
  }
};
