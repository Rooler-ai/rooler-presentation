import axios from "axios";

/**
 * `POST /bills/{bill_uuid}/balance-links` derives `amount_applied` itself for a
 * balance on an instalment schedule and refuses one if you send it anyway —
 * the one exception is a balance with **no** schedule at all (an ad-hoc escrow
 * or advance), where nothing exists to derive a figure from and the server
 * answers `BalanceHasNoScheduleAmountRequired` (400) instead of applying it.
 *
 * `VendorBalanceCandidate` doesn't distinguish "no schedule" from "schedule
 * exhausted" (`next_installment_uuid` is null either way), so the only correct
 * way to tell them apart is to ask the server: try the call with no amount,
 * and only prompt for one when it comes back this specific error.
 */
export function isBalanceNoScheduleError(error: unknown): boolean {
  return matchesBalanceLinkError(error, "BalanceHasNoScheduleAmountRequired");
}

/**
 * Another un-posted bill already claims what is left of this account. A link
 * doesn't move the balance until its bill posts, so without this cap two drafts
 * would each claim the whole remaining amount and pay it out twice — the fix is
 * to post or discard the other bill, which the server's own message won't say.
 */
export function isBalanceCoveredByOtherBillsError(error: unknown): boolean {
  return matchesBalanceLinkError(error, "BalanceCoveredByOtherBills");
}

function matchesBalanceLinkError(error: unknown, code: string): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 400) return false;
  try {
    return new RegExp(code, "i").test(JSON.stringify(error.response.data ?? ""));
  } catch {
    return false;
  }
}
