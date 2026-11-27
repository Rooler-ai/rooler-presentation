/**
 * Display names for the tender preview's small closed sets.
 *
 * What used to live here — the X12 qualifier tables (G62 time, L11/N9
 * reference, weight) — is gone with `parsed`: the backend resolves those into
 * `scheduled_*` and named `references` now, so nothing on this side decodes
 * codes any more.
 */

/** `PP`/`CC`/`TP` reach us already translated; these only title-case them. */
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  prepaid: "Prepaid",
  collect: "Collect",
  third_party: "Third party",
};

/** `references` keys, named as the load's own meta names them. */
export const REFERENCE_LABELS: Record<string, string> = {
  bol: "BOL",
  po: "PO",
  pro_number: "PRO",
  pickup_number: "Pickup #",
  delivery_number: "Delivery #",
};
