"use client";

import { ChevronsUpDown, LogOut, Settings } from "lucide-react";

import { useLogout } from "@/entities/user";
import { cn } from "@/shared/lib/cn";
import { tenantSettingsPath } from "@/shared/lib/tenant-settings-path";
import { useScopedRouter } from "@/shared/ui";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { useSidebar } from "@/shared/ui/components/sidebar";

/** "Topilov Asadbek" → "TA"; falls back to the first character for single-word names. */
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

export function NavUser({
  user,
}: {
  user: {
    name: string;
    email: string;
    avatar: string;
  };
}) {
  const { isMobile, state } = useSidebar();
  // Scoped: the settings page keeps the organization and the company selection.
  const router = useScopedRouter();
  const logoutMutation = useLogout();

  // Collapsed rail: the card shrinks to the avatar alone; name, email and chevron drop out.
  const isRail = state === "collapsed" && !isMobile;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex items-center rounded-xl border border-border bg-background outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[state=open]:bg-sidebar-accent",
          isRail ? "p-1.5" : "w-full justify-between gap-2 py-1 pl-1.5 pr-3",
        )}
        aria-label={isRail ? user.name : undefined}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Avatar className="size-8 shrink-0 rounded-lg">
            {user.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
            <AvatarFallback className="rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
              {initialsOf(user.name)}
            </AvatarFallback>
          </Avatar>
          {!isRail && (
            <span className="grid min-w-0 flex-1 text-left">
              <span className="truncate text-sm font-medium text-foreground">{user.name}</span>
              <span className="truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
          )}
        </span>
        {!isRail && (
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
        side={isMobile ? "bottom" : "right"}
        align="end"
        sideOffset={4}
      >
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="cursor-pointer text-sm"
            onSelect={(e) => {
              e.preventDefault();
              router.push(tenantSettingsPath("account"));
            }}
          >
            <Settings className="h-4 w-4" />
            Settings
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer text-sm"
            onSelect={(e) => {
              e.preventDefault();
              // GlobalLoadingOverlay picks up the ["logout"] mutation and shows the status.
              logoutMutation.mutate();
            }}
            disabled={logoutMutation.isPending}
          >
            <LogOut className="h-4 w-4" />
            {logoutMutation.isPending ? "Logging out..." : "Logout"}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
