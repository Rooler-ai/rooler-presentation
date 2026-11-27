"use client";

/**
 * The user's answer to a paused action, by its `pending_uuid`, from the moment the
 * resume request succeeds until `ai.run.resumed` clears the run's pending state.
 *
 * Two places read it: the approval bar over the composer drops a decided action at
 * once (the run is still `pending` for a moment), and the reply in the thread says
 * "Accepted" / "Rejected" instead of "Waiting for your approval…". Browser memory
 * only — after a reload a decided action is no longer pending on the backend.
 */
import { useSyncExternalStore } from "react";

/**
 * Accepted — plain, or with a standing approval the backend recorded for the tool
 * (`allowed`: it may record less than asked, `always` → `session` for a risky tool) — or
 * rejected.
 */
export type PendingDecision = "approved" | "approved-for-session" | "approved-always" | "rejected";

const decisions = new Map<string, PendingDecision>();
const listeners = new Set<() => void>();
/** Bumped on every write — the snapshot of hooks that read several decisions. */
let version = 0;

function emit() {
  version += 1;
  listeners.forEach((listener) => listener());
}

export function recordPendingDecision(pendingUuid: string, decision: PendingDecision) {
  decisions.set(pendingUuid, decision);
  emit();
}

export function readPendingDecision(pendingUuid: string | undefined): PendingDecision | undefined {
  return pendingUuid ? decisions.get(pendingUuid) : undefined;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Re-renders when any decision is recorded; read with `readPendingDecision`. */
export function usePendingDecision(pendingUuid: string | undefined): PendingDecision | undefined {
  return useSyncExternalStore(
    subscribe,
    () => readPendingDecision(pendingUuid),
    () => undefined,
  );
}

/** Re-renders on every recorded decision — for a component that filters a list by them. */
export function usePendingDecisionsVersion(): number {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
}

/** Test helper: forget every decision. */
export function resetPendingDecisions() {
  decisions.clear();
  emit();
}
