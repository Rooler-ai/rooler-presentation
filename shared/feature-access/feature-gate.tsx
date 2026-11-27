"use client";

import type { ReactNode } from "react";
import { notFound } from "next/navigation";

import type { FeatureKey } from "@/shared/api/generated/models";

import { UpgradePrompt } from "./upgrade-prompt";
import { useFeatureAccess } from "./use-feature-access";

export interface FeatureGateProps {
  feature: FeatureKey;
  /** Rendered for `enabled`. */
  children: ReactNode;
  /** Rendered while auth/me has not resolved — never the "off" branch. Defaults to nothing. */
  loading?: ReactNode;
  /**
   * Rendered for `locked` (released, not in the plan). Omit to render nothing;
   * pass `<UpgradePrompt requiredPlan=… />` — or `true` for the default prompt —
   * where the customer should see the upsell.
   */
  locked?: ReactNode | true;
}

/**
 * Declarative feature gate for a piece of UI (ADR 0005 §5). `hidden` and
 * `error` render nothing: an unreleased feature must not leak, and a failed
 * auth/me is handled by the app-level auth flow, not here. Combine with
 * `<Can>` when the action also needs a permission — access and permission are
 * separate layers, and the UI shows the feature only when both hold.
 */
export function FeatureGate({ feature, children, loading = null, locked }: FeatureGateProps) {
  const access = useFeatureAccess(feature);
  switch (access.status) {
    case "enabled":
      return <>{children}</>;
    case "loading":
      return <>{loading}</>;
    case "locked":
      if (locked === true)
        return <UpgradePrompt requiredPlan={access.requiredPlan} feature={feature} />;
      return <>{locked ?? null}</>;
    default:
      return null;
  }
}

export interface RequireFeatureProps {
  feature: FeatureKey;
  children: ReactNode;
  /** Shown while auth/me resolves; defaults to nothing (the cache is seeded by the server, so this is rare). */
  loading?: ReactNode;
}

/**
 * Section / page guard: the `RequirePermissions` counterpart for feature
 * access. `hidden` → the route does not exist (`notFound()`), so a direct URL
 * to an unreleased feature answers 404 exactly as the backend does; `locked`
 * → the upgrade screen instead of the page; `error` → nothing, the auth flow
 * takes over. Wrap the segment's `layout.tsx` with it, inside the permission
 * guard.
 */
export function RequireFeature({ feature, children, loading = null }: RequireFeatureProps) {
  const access = useFeatureAccess(feature);
  switch (access.status) {
    case "enabled":
      return <>{children}</>;
    case "loading":
      return <>{loading}</>;
    case "locked":
      return (
        <div className="flex flex-1 items-start justify-center p-6">
          <UpgradePrompt
            requiredPlan={access.requiredPlan}
            feature={feature}
            className="w-full max-w-[480px]"
          />
        </div>
      );
    case "hidden":
      notFound();
    // eslint-disable-next-line no-fallthrough -- `notFound()` throws; nothing renders past it.
    default:
      return null;
  }
}
