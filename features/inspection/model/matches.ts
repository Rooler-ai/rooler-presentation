/**
 * §33 matching roadside inspections (and crashes) to drivers
 * (`docs/guides/fleet/01-driver-inspections-matching.md`) — the values the
 * backend sends as plain strings, typed once.
 */

/** A "Needs a person" card. open → asked (SMS sent) → open (answer recorded); resolved / dismissed are final. */
export type MatchStatus = "open" | "asked" | "resolved" | "dismissed";

/** The cards still waiting on someone — the list returns every status unless filtered. */
export const OPEN_MATCH_STATUSES: readonly MatchStatus[] = ["open", "asked"];

/** querykit filter for the open cards. */
export const OPEN_MATCHES_FILTER = JSON.stringify({ status: { $in: OPEN_MATCH_STATUSES } });

/** Why a DataQs request is filed (sending `reason` makes notes of 20+ chars required). */
export type DataQsReason = "eld_transfer_failed" | "wrong_driver" | "violation_mismatch" | "other";

export const DATAQS_REASON_OPTIONS: readonly { value: DataQsReason; label: string }[] = [
  { value: "eld_transfer_failed", label: "He had a log; the ELD transfer failed" },
  { value: "wrong_driver", label: "Wrong driver on the inspection" },
  { value: "violation_mismatch", label: "The violation doesn't match what happened" },
  { value: "other", label: "Something else" },
];
