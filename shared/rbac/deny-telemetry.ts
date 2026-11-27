import { breadcrumb, reportMessage } from "@/shared/lib";

/**
 * Telemetry for route-guard denials (F100). ~90 layouts route through
 * `RequirePermissions`; a misconfigured landing that bounces two guards into
 * each other, catalog drift after a backend permission rename, or the AuthKit
 * refresh race tripping the hard-reload fallback were all unobservable.
 */

/** Both signals group under one issue — a loop is a loop whichever guard notices it. */
export const RBAC_DENIED_LOOP_FINGERPRINT = ["rbac-denied-loop"];

/** Two denials of the same guard closer than this = a redirect loop. */
export const DENY_LOOP_WINDOW_MS = 5_000;

/**
 * Denials closer than this are the same render pass (StrictMode double
 * effects, a layout and page guard with identical permissions), not a loop.
 */
export const DENY_SAME_PASS_MS = 250;

export interface DenialInfo {
  permissions: readonly string[];
  pathname: string;
  target: string;
}

const lastDenialAt = new Map<string, number>();

/** Test hook — the map is module state and would leak between cases. */
export const resetDenyTelemetry = (): void => {
  lastDenialAt.clear();
};

/**
 * Records one denial: always a breadcrumb; a `rbac-denied-loop` message when
 * the same guard (permissions + target) denied within `DENY_LOOP_WINDOW_MS`.
 * Returns whether a loop was reported (for tests).
 */
export const recordRbacDenial = (info: DenialInfo, now: number = Date.now()): boolean => {
  const key = `${[...info.permissions].sort().join(",")}→${info.target}`;
  const data = { permissions: [...info.permissions], pathname: info.pathname, target: info.target };

  breadcrumb("rbac", "route guard denied", data, "warning");

  const prev = lastDenialAt.get(key);
  lastDenialAt.set(key, now);
  if (prev === undefined) return false;

  const gap = now - prev;
  if (gap <= DENY_SAME_PASS_MS || gap >= DENY_LOOP_WINDOW_MS) return false;

  reportMessage("rbac guard denied twice within 5s", {
    fingerprint: RBAC_DENIED_LOOP_FINGERPRINT,
    tags: { flow: "rbac_guard", target: info.target },
    extra: { ...data, gap_ms: gap },
  });
  return true;
};

/**
 * `replaceRobustly` gave up on the soft transition and is about to reload.
 * Reported under the loop fingerprint: the reload restarts the same guard
 * chain, so a repeat is exactly the loop case.
 */
export const reportHardReloadFallback = (target: string, pathname: string): void => {
  reportMessage("rbac redirect fell back to a hard reload", {
    fingerprint: RBAC_DENIED_LOOP_FINGERPRINT,
    tags: { flow: "rbac_redirect", target },
    extra: { target, pathname },
  });
};
