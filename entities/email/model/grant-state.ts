/**
 * States in which a mailbox can't be read or sent from, so the UI offers a
 * reconnect instead. The backend's vocabulary is `active | error | revoked |
 * disconnected` — `expired` became `error`, and `pending` is gone. Any other
 * value counts as usable, as it did before.
 */
const STALE_GRANT_STATES: ReadonlySet<string> = new Set(["error", "revoked", "disconnected"]);

export const isGrantStale = (grant: { state?: string | null }): boolean =>
  STALE_GRANT_STATES.has(grant.state ?? "");
