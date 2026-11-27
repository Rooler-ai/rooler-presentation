"use client";

import * as React from "react";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Button } from "@/shared/ui/components/button";
import { RiExpandUpDownLine, RiAddLine } from "@remixicon/react";
import { isGrantStale, useEmailGrants, useReconnectMailbox } from "@/entities/email";
import { Loader2, Mail, TriangleAlert } from "lucide-react";
import { capitalize } from "@/shared/lib/format";

interface EmailGrantSwitcherProps {
  selectedGrantUuid?: string;
  onSelectGrant?: (grantUuid: string) => void;
  onConnectNew?: () => void;
}

export function EmailGrantSwitcher({
  selectedGrantUuid,
  onSelectGrant,
  onConnectNew,
}: EmailGrantSwitcherProps) {
  const grants = useEmailGrants();
  const { reconnect, pendingUuid } = useReconnectMailbox();

  // Mailboxes that need reconnecting can't be selected
  const activeGrants = grants.filter((g) => !isGrantStale(g));
  const expiredGrants = grants.filter(isGrantStale);

  const activeGrant = activeGrants.find((g) => g.uuid === selectedGrantUuid) || activeGrants[0];

  // Selecting a grant is a synchronous parent callback — there is nothing to
  // await or catch (F133); a throw in the parent belongs to its boundary.
  const handleSwitchGrant = (grantUuid: string) => {
    if (grantUuid === activeGrant?.uuid) return;
    onSelectGrant?.(grantUuid);
  };

  if (!grants.length) return null;

  // If all grants are expired, don't show the switcher
  if (activeGrants.length === 0) return null;

  // Get display name for a grant
  const getGrantName = (grant: typeof activeGrant) => {
    if (!grant) return "Select Email";
    return grant.authenticated_email;
  };

  // Get initials for avatar
  const getInitials = (grant: typeof activeGrant) => {
    if (!grant) return "EM";

    const username = grant.authenticated_email.split("@")[0];
    return username ? username.slice(0, 2).toUpperCase() : "EM";
  };

  // Get provider color
  const getProviderColor = (provider: string) => {
    switch (provider) {
      case "google":
        return "text-red-600";
      case "microsoft":
        return "text-blue-600";
      default:
        return "text-green-600";
    }
  };

  // Get provider name
  const getProviderName = (provider: string) => {
    switch (provider) {
      case "google":
        return "Gmail";
      case "microsoft":
        return "Outlook";
      default:
        return capitalize(provider);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-2 px-3 min-w-[160px] data-[state=open]:bg-accent"
        >
          <Avatar className="h-5 w-5 shrink-0">
            <AvatarFallback
              className={`text-xs bg-green-600/10 ${activeGrant ? getProviderColor(activeGrant.provider) : "text-green-600"}`}
            >
              {getInitials(activeGrant)}
            </AvatarFallback>
          </Avatar>
          <span className="flex-1 truncate text-xs font-medium text-left">
            {getGrantName(activeGrant)}
          </span>
          <RiExpandUpDownLine
            className="shrink-0 text-muted-foreground/60"
            size={14}
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-[240px]" align="end" side="bottom" sideOffset={4}>
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Email Accounts
        </DropdownMenuLabel>
        {activeGrants.map((grant) => (
          <DropdownMenuItem
            key={grant.uuid}
            onClick={() => handleSwitchGrant(grant.uuid)}
            className="gap-2 p-2"
            disabled={grant.uuid === activeGrant?.uuid}
          >
            <Avatar className="h-6 w-6">
              <AvatarFallback
                className={`text-xs bg-green-600/10 ${getProviderColor(grant.provider)}`}
              >
                {getInitials(grant)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{grant.authenticated_email}</p>
              <div className="flex items-center gap-1">
                <Mail className={`h-3 w-3 ${getProviderColor(grant.provider)}`} />
                <p className={`text-xs ${getProviderColor(grant.provider)}`}>
                  {getProviderName(grant.provider)}
                </p>
              </div>
            </div>
            {grant.uuid === activeGrant?.uuid && (
              <div className="ml-auto h-2 w-2 rounded-full bg-green-600" />
            )}
          </DropdownMenuItem>
        ))}
        {expiredGrants.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs text-amber-600 flex items-center gap-2">
              <TriangleAlert className="h-3 w-3" />
              Expired Accounts
            </DropdownMenuLabel>
            {expiredGrants.map((grant) => (
              <DropdownMenuItem
                key={grant.uuid}
                onSelect={(e) => {
                  e.preventDefault();
                  void reconnect(grant);
                }}
                disabled={pendingUuid !== null}
                className="gap-2 p-2"
              >
                <Avatar className="h-6 w-6">
                  <AvatarFallback className={`text-xs bg-amber-500/10 text-amber-600`}>
                    {getInitials(grant)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{grant.authenticated_email}</p>
                  <div className="flex items-center gap-1">
                    {pendingUuid === grant.uuid ? (
                      <Loader2 className="h-3 w-3 animate-spin text-amber-600" />
                    ) : (
                      <TriangleAlert className="h-3 w-3 text-amber-600" />
                    )}
                    <p className="text-xs text-amber-600">Expired - click to reconnect</p>
                  </div>
                </div>
              </DropdownMenuItem>
            ))}
          </>
        )}
        {onConnectNew && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onConnectNew} className="gap-2 p-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-muted">
                <RiAddLine size={14} />
              </div>
              <span className="text-sm">Connect New Email</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
