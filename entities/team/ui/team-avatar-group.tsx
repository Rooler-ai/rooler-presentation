"use client";

import { cn } from "@/shared/lib/cn";
import { getInitials } from "@/shared/lib/format";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import { AvatarGroup, type AvatarGroupSize } from "@/shared/ui/components/avatar-group";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import { useTeamMembers } from "../hooks/use-team-members-index";
import type { TeamSummary } from "../model/types";

/** Names listed in the tooltip before the rest fold into "+N more". */
const TOOLTIP_NAMES = 8;

const AVATAR_SIZE: Record<AvatarGroupSize, string> = {
  xs: "size-5 text-[9px]",
  sm: "size-6 text-[10px]",
  md: "size-8 text-xs",
};

export interface TeamAvatarGroupProps {
  team: TeamSummary;
  size?: AvatarGroupSize;
  /** Avatars drawn before the rest collapse into a `+N` tally. */
  max?: number;
  /** Puts the team name after the avatars (tables); the tooltip names it either way. */
  showName?: boolean;
  className?: string;
}

/**
 * A team as its members' avatars, with a hover card naming the team and
 * listing who is on it. The roster comes from the shared members index (one
 * directory read per company), so a column of these costs no extra requests.
 * A team the directory resolves nobody for falls back to the team's own
 * initials rather than an empty stack.
 */
export function TeamAvatarGroup({
  team,
  size = "sm",
  max = 3,
  showName = false,
  className,
}: TeamAvatarGroupProps) {
  const { members, isLoading } = useTeamMembers(team.uuid);

  const listed = members.slice(0, TOOLTIP_NAMES);
  const more = members.length - listed.length;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          // Focusable so keyboard users reach the roster too.
          tabIndex={0}
          className={cn(
            "inline-flex min-w-0 items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            className,
          )}
        >
          {isLoading ? (
            <Skeleton className={cn("shrink-0 rounded-full", AVATAR_SIZE[size])} />
          ) : members.length > 0 ? (
            <AvatarGroup
              items={members.map((member) => ({ id: member.uuid, name: member.fullName }))}
              max={max}
              size={size}
            />
          ) : (
            <Avatar className={cn(AVATAR_SIZE[size], "ring-2 ring-surface")}>
              <AvatarFallback className="bg-surface-secondary font-semibold uppercase tracking-tight text-label-secondary">
                {getInitials(team.name)}
              </AvatarFallback>
            </Avatar>
          )}
          {showName ? <span className="truncate text-sm">{team.name}</span> : null}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" align="start" className="px-3 py-2">
        <p className="font-semibold">{team.name}</p>
        <p className="text-xs text-muted-foreground">
          {isLoading
            ? "Team · loading members…"
            : `Team · ${members.length} member${members.length === 1 ? "" : "s"}`}
        </p>
        {listed.length > 0 ? (
          <ul className="mt-1.5 space-y-0.5 text-xs">
            {listed.map((member) => (
              <li key={member.uuid} className="truncate">
                {member.fullName}
              </li>
            ))}
            {more > 0 ? <li className="text-muted-foreground">+{more} more</li> : null}
          </ul>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}
