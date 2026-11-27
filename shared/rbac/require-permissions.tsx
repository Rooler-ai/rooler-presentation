"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { toast } from "sonner";

import { useScopedHref } from "@/shared/tenancy";

import { recordRbacDenial } from "./deny-telemetry";
import { hasAnyPermission } from "./has-any-permission";
import { resolveLandingPath } from "./landing";
import { replaceRobustly } from "./replace-robustly";
import type { Permission } from "./permissions";
import { usePermissions } from "./use-can";

export interface RequirePermissionsProps {
  /** Any-of: the subtree renders when at least one is granted. */
  permissions: readonly Permission[];
  children: ReactNode;
  /**
   * Where to send a user who lacks every permission — app-relative, scoped
   * to the organization and the company selection here. Defaults to the
   * first section the member may read (`resolveLandingPath`) — resolved here
   * on the client rather than by bouncing through the tenant root, whose
   * server-side redirect does not complete on a client-side transition.
   * Never point this at a gated page or two guards will bounce each other
   * forever.
   */
  redirectTo?: string;
  /**
   * App-relative alternative to `redirectTo` (e.g. `/company-settings`), for
   * an area whose index page resolves a readable section. Use it to keep a
   * denied member inside that area.
   */
  fallbackSection?: string;
}

/**
 * Route / layout guard. Permissive while auth/me is still loading (no
 * flash-redirect on deep links); once the permission set resolves, a user
 * without any of `permissions` gets a toast and is replaced out.
 *
 * Wrap the section `layout.tsx` for read access and the `.../new` page for
 * create access — see `app/[org]/company-settings/layout.tsx`.
 */
export const RequirePermissions = ({
  permissions,
  children,
  redirectTo,
  fallbackSection,
}: RequirePermissionsProps) => {
  const router = useRouter();
  // Guards only mount under `/[org]`, so the organization is always there.
  const scopedHref = useScopedHref();
  const granted = usePermissions();

  const isAllowed = hasAnyPermission(granted, permissions);
  // Every caller passes an inline array literal, so `permissions` changes
  // identity on each render; keyed on it, the denial effect re-fired on a
  // re-render before the redirect unmounted the guard and misreported a
  // `rbac-denied-loop`. The sorted string is stable across renders.
  const permissionsKey = [...permissions].sort().join(",");
  const target = scopedHref(redirectTo ?? fallbackSection ?? resolveLandingPath(granted));

  useEffect(() => {
    if (isAllowed) return;
    // Breadcrumb per denial + a `rbac-denied-loop` event when this guard denies
    // again within seconds (F100) — the only signal that two guards are
    // bouncing each other.
    recordRbacDenial({
      permissions: permissionsKey.split(","),
      pathname: window.location.pathname,
      target,
    });
    // One toast per denial even when nested guards (or StrictMode) fire twice.
    toast.custom(
      () => (
        <div className="rounded-md border border-red-500/50 bg-background px-4 py-3 text-red-600 shadow-lg">
          <p className="text-sm">
            <CircleAlert className="me-3 -mt-0.5 inline-flex opacity-60" size={16} aria-hidden />
            You don&apos;t have permission to access this page.
          </p>
        </div>
      ),
      { id: "rbac-denied" },
    );
    return replaceRobustly(router, target);
  }, [isAllowed, permissionsKey, router, target]);

  if (!isAllowed) return null;
  return <>{children}</>;
};
