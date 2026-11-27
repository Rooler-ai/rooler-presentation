"use client";

import type { ReactNode } from "react";
import { useAuth as useAuthKit } from "@workos-inc/authkit-nextjs/components";

import {
  type AuthMeCachePayload,
  type CurrentOrganizationRef,
  isCurrentOrganization,
  orderOrganizations,
  otherOrganizations,
  useMyOrganizationsQuery,
  useSwitchOrganization,
} from "@/entities/user";
import { useAuthMeCache } from "@/shared/auth/auth-me-cache";
import { cn } from "@/shared/lib/cn";
import { useOrgOptional } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  IconCheck,
  IconChevronDown,
  IconRefreshCw,
  IconSwitchHorizontal02,
} from "@/shared/ui/icons";

import { OrgAvatar } from "./org-avatar";

/**
 * The organization the session is in: the page's under `/[org]`, otherwise the
 * cached context's (the global routes `/` and `/forbidden` render the switcher
 * too) — and, for a session the backend rejected (no context at all, the No
 * Access card), the WorkOS id AuthKit holds, so the organization the session
 * is already on is marked current rather than offered as a target that would
 * only land on the same card again.
 */
const useCurrentOrganization = (): CurrentOrganizationRef => {
  const org = useOrgOptional();
  const me = useAuthMeCache<AuthMeCachePayload>();
  const { organizationId } = useAuthKit();
  return { uuid: org?.uuid ?? me?.organization?.uuid ?? null, workosOrgId: organizationId ?? null };
};

/**
 * Whether the switcher has anything to offer — for a host that shows a static
 * identity row otherwise (the sidebar brand row), so a single-organization
 * customer sees no dropdown affordance at all. `false` while the list loads.
 */
export const useCanSwitchOrganization = (): boolean => {
  const { data } = useMyOrganizationsQuery();
  const current = useCurrentOrganization();
  return data !== undefined && otherOrganizations(data, current).length > 0;
};

export type OrgSwitcherProps = {
  /** The trigger, rendered `asChild`; default: an outline "Switch organization" button. */
  children?: ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom" | "left" | "right";
  /** Extra classes on the menu panel — width, offsets. */
  contentClassName?: string;
};

/**
 * The organizations of the user (logo, name, role) with the current one
 * checked; picking another switches the WorkOS session and reloads the app
 * on that organization's root. Renders nothing while the list loads, when
 * it failed, or when there is nothing to switch to — so a single-holding
 * customer never sees it.
 *
 * The menu stays open while a switch is in flight (its row spins, the rest
 * is disabled) until the document leaves for `/api/auth/switch-org`; a row
 * the switch cannot start on gets the toast and the menu is still there to
 * retry or close.
 */
export const OrgSwitcher = ({
  children,
  align = "start",
  side = "bottom",
  contentClassName,
}: OrgSwitcherProps) => {
  const { data } = useMyOrganizationsQuery();
  const current = useCurrentOrganization();
  const switchOrganization = useSwitchOrganization();

  if (!data || otherOrganizations(data, current).length === 0) return null;

  const rows = orderOrganizations(data, current);
  const pendingUuid = switchOrganization.isPending ? switchOrganization.variables?.uuid : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {children ?? (
          <Button type="button" variant="outline" className="h-10 gap-2 rounded-xl px-4">
            <IconSwitchHorizontal02 className="size-5" aria-hidden />
            Switch organization
            <IconChevronDown className="size-4 text-label-secondary" aria-hidden />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        side={side}
        sideOffset={6}
        className={cn("w-72 rounded-xl border-line p-1.5", contentClassName)}
      >
        <DropdownMenuLabel className="px-2 pb-1.5 text-xs font-medium text-label-tertiary">
          Organizations
        </DropdownMenuLabel>
        {rows.map((organization) => {
          const isCurrent = isCurrentOrganization(organization, current);
          const isPendingRow = organization.uuid === pendingUuid;
          return (
            <DropdownMenuItem
              key={organization.uuid}
              disabled={!isCurrent && switchOrganization.isPending}
              aria-current={isCurrent ? "true" : undefined}
              className="gap-3 rounded-lg px-2 py-2"
              onSelect={(event) => {
                if (isCurrent) return;
                // Keep the panel open: the row's spinner is the feedback until
                // the document reloads, and a failure leaves the list in place.
                event.preventDefault();
                switchOrganization.mutate(organization);
              }}
            >
              <OrgAvatar name={organization.name} logoUrl={organization.logo_url} />
              <span className="grid min-w-0 flex-1 text-left">
                <span className="truncate text-sm font-medium text-label">{organization.name}</span>
                <span className="truncate text-xs text-label-secondary">
                  {organization.role.name}
                </span>
              </span>
              {isPendingRow ? (
                <IconRefreshCw
                  className="size-4 shrink-0 animate-spin text-label-secondary"
                  aria-hidden
                />
              ) : isCurrent ? (
                <IconCheck className="size-4 shrink-0 text-primary" aria-hidden />
              ) : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
