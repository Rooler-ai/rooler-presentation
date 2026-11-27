/**
 * Shorter wording for the load appointment fields, shared by every board that
 * lists loads (the Loads table, Accounts receivable's completed loads).
 *
 * `query-config` calls them "Pickup appointment time" / "Delivery appointment
 * time" — accurate, but too long for a toolbar button that also shows the
 * picked window, and "appointment" is what every date on a load board means
 * anyway. Keyed by query-config path, so a board that does not expose the field
 * simply never reads the entry.
 *
 * Drop this once the backend shortens the labels themselves (see BAC-374's
 * sibling note) — one wording per field belongs in `query-config`, not here.
 */
export const LOAD_FILTER_LABELS: Record<string, string> = {
  first_pickup_at: "Pickup Time",
  last_delivery_at: "Delivery Time",
};
