"use client";

import type { ReactNode } from "react";
import { LogOut } from "lucide-react";

import { useLogout } from "@/entities/user";
import { Button } from "@/shared/ui/components/button";
import { IconChevronDown, IconLock01, IconSwitchHorizontal02 } from "@/shared/ui/icons";
import { OrgSwitcher, useCanSwitchOrganization } from "@/widgets/org-switcher";

import { noAccessCopy, type NoAccessReason } from "../lib/no-access-copy";

export type NoAccessCardProps = {
  reason: NoAccessReason;
  /** The organization a `company` refusal happened in, when the caller has a context payload. */
  organizationName?: string | null;
  /** A primary action above Sign out — `/forbidden`'s "Go to <org>" button. */
  action?: ReactNode;
};

/**
 * The one screen a session with nothing to open can reach — the root landing
 * (`app/page.tsx`) and `/forbidden` both render it. No `/{org}` URL can be
 * built for it (a rejected session has no organization slug; a member without
 * a company has nowhere to scope a request to), so the card itself carries the
 * ways out: the user's other organizations (`GET /auth/me/organizations` is
 * bearer-only, so it lists them even when `/auth/me/context` was refused),
 * the caller's action, and Sign out. Design tokens only — it renders outside
 * the tenant shell.
 */
export const NoAccessCard = ({ reason, organizationName, action }: NoAccessCardProps) => {
  const logout = useLogout();
  const canSwitch = useCanSwitchOrganization();
  const copy = noAccessCopy(reason, organizationName);

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6 rounded-3xl border border-line bg-surface p-8 text-center shadow-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-surface-secondary text-label-secondary">
          <IconLock01 className="size-7" aria-hidden />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-label">{copy.title}</h1>
          <p className="text-sm text-label-secondary">{copy.body}</p>
        </div>

        <div className="flex flex-col gap-3">
          {canSwitch ? (
            <div className="space-y-2">
              <p className="text-xs text-label-tertiary">{copy.switchHint}</p>
              <OrgSwitcher
                align="center"
                contentClassName="w-(--radix-dropdown-menu-trigger-width) min-w-72"
              >
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full justify-between rounded-xl px-4"
                >
                  <span className="flex items-center gap-2">
                    <IconSwitchHorizontal02 className="size-5" aria-hidden />
                    Switch organization
                  </span>
                  <IconChevronDown className="size-4 text-label-secondary" aria-hidden />
                </Button>
              </OrgSwitcher>
            </div>
          ) : null}

          {action}

          <Button
            type="button"
            variant="ghost"
            className="h-11 w-full gap-2 rounded-xl text-label-secondary"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <LogOut className="size-5" aria-hidden />
            Sign out
          </Button>
        </div>

        <p className="text-xs text-label-tertiary">{copy.footer}</p>
      </div>
    </main>
  );
};
