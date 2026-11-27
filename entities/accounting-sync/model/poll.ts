import { isAccountingSyncPending, type AccountingSyncState } from "./accounting-sync";

/** How soon a read is asked again while its document's sync is in flight. */
const POLL_MS = 4000;

/** A sync is a matter of seconds: past this it is stuck, and asking again will not unstick it. */
const GIVE_UP_AFTER_MS = 2 * 60 * 1000;

/** When each read was first seen `pending`, by the read's query hash. */
const pendingSince = new Map<string, number>();

/**
 * `refetchInterval` of a read that carries `accounting_sync`: `pending` is a
 * moment, not a place to stand — the read is asked again until the sync has
 * landed, and left alone otherwise. A record that stays `pending` (a worker
 * that died mid-sync) is given two minutes, then the read is left alone too: a
 * reload or a Sync press reads it again.
 *
 * ```ts
 * refetchInterval: (query) =>
 *   accountingSyncPollInterval(query.queryHash, query.state.data?.accounting_sync),
 * ```
 */
export const accountingSyncPollInterval = (
  queryHash: string,
  sync: AccountingSyncState | null | undefined,
): number | false => {
  if (!isAccountingSyncPending(sync)) {
    pendingSince.delete(queryHash);
    return false;
  }
  const since = pendingSince.get(queryHash) ?? Date.now();
  pendingSince.set(queryHash, since);
  return Date.now() - since < GIVE_UP_AFTER_MS ? POLL_MS : false;
};
