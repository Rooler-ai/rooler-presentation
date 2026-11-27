"use client";

import { usePathname } from "next/navigation";

import { cn } from "@/shared/lib/cn";
import { hasAnyPermission, PERMISSIONS, usePermissions } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconShieldZap } from "@/shared/ui/icons";

/**
 * Cyber defense in the topbar, right after Create new: an icon tile drawn like
 * the Refresh button beside it (40px, 14px radius), the shield-and-bolt mark,
 * named by its tooltip. The organization's mail-security overview and
 * advisories, where the weekly digest links. Any of `personal_integration:read`
 * (my numbers) / `mail_security:read` (the organization's) — the route's own guard.
 */
export function CyberDefenseLink() {
  const permissions = usePermissions();
  const active = /\/cyber-defense(\/|$)/.test(usePathname());

  if (
    !hasAnyPermission(permissions, [
      PERMISSIONS.PERSONAL_INTEGRATION_READ,
      PERMISSIONS.MAIL_SECURITY_READ,
    ])
  ) {
    return null;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <ScopedLink
          href="/cyber-defense"
          aria-current={active ? "page" : undefined}
          aria-label="Cyber defense"
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[14px] border border-line text-label transition-colors",
            "outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            active ? "bg-surface-tertiary" : "bg-surface hover:bg-surface-secondary",
          )}
        >
          <IconShieldZap className="size-5" aria-hidden />
        </ScopedLink>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="dark px-2 py-1 text-xs" showArrow>
        Cyber defense
      </TooltipContent>
    </Tooltip>
  );
}
