import type { useRouter } from "next/navigation";

import { breadcrumb } from "@/shared/lib";
import { reportHardReloadFallback } from "./deny-telemetry";

type AppRouter = ReturnType<typeof useRouter>;

/**
 * `router.replace` that survives the first-paint race: on a full page load
 * AuthKit's session refresh issues a `router.refresh()` that re-renders the
 * original path and can drop a transition started in the same tick. If the
 * URL has not moved shortly after, fall back to a hard navigation — the
 * guard/landing redirects that use this are rare enough to afford a reload.
 * Returns a cleanup for the effect that called it.
 */
export const replaceRobustly = (router: AppRouter, target: string): (() => void) => {
  router.replace(target);
  const [targetPath] = target.split("?");
  const fallback = window.setTimeout(() => {
    if (window.location.pathname === targetPath) return;
    // The reload is the signal that the soft transition was swallowed (F100):
    // one event per occurrence, sent before the page goes away.
    const pathname = window.location.pathname;
    breadcrumb("rbac", "soft redirect did not land — hard reload", { target, pathname }, "warning");
    reportHardReloadFallback(target, pathname);
    window.location.replace(target);
  }, 1500);
  return () => window.clearTimeout(fallback);
};
