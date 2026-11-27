/**
 * "A message was just sent" — so the first user bubble to mount afterwards
 * plays its appearance, and the persisted copy that replaces the optimistic
 * one later does not play it a second time.
 *
 * A module-level slot rather than React state: the composer that sent may
 * already be gone (the new-thread screen turns into the thread on Send), and
 * nothing needs to re-render on it. A mark not taken within a few seconds is stale.
 */
const MAX_AGE_MS = 4000;

let sentAt: number | null = null;

export function markJustSent(now = Date.now()) {
  sentAt = now;
}

/** Look without taking — safe during render (React may call it twice). */
export function peekJustSent(now = Date.now()): number | null {
  return sentAt !== null && now - sentAt <= MAX_AGE_MS ? sentAt : null;
}

/** Mark the send as used (from an effect), unless a newer send replaced it meanwhile. */
export function releaseJustSent(mark: number) {
  if (sentAt === mark) sentAt = null;
}
