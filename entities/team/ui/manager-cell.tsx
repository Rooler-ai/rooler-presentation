"use client";

import { cn } from "@/shared/lib/cn";
import { DispatcherPageLink } from "@/shared/ui";
import type { AvatarGroupSize } from "@/shared/ui/components/avatar-group";

import type { TeamSummary } from "../model/types";
import { TeamAvatarGroup } from "./team-avatar-group";

export interface ManagerCellProps {
  /** The dispatcher's display name (`current_dispatcher.name`, `dispatcher.user.full_name`…). */
  dispatcherName?: string | null;
  /**
   * The dispatcher's uuid, when the row carries one — the name is then a link
   * to their detail page. Several payloads still send the name alone, and
   * those keep rendering plain text.
   */
  dispatcherUuid?: string | null;
  /** `managing_team` on a driver, `assigned_team` on a load / live-board row. */
  team?: TeamSummary | null;
  size?: AvatarGroupSize;
  className?: string;
}

/**
 * The "Dispatcher" value of a driver, a load or a live-board row: the person's
 * name when one manages it, the team's avatar group (name + roster on hover)
 * when a team does, a dash when neither. One cell for both slots — the
 * backend explainer (#174) asks that a team-managed record never reads as
 * "unassigned".
 */
export function ManagerCell({
  dispatcherName,
  dispatcherUuid,
  team,
  size = "xs",
  className,
}: ManagerCellProps) {
  if (team) {
    return <TeamAvatarGroup team={team} size={size} showName className={className} />;
  }

  const name = dispatcherName?.trim();
  if (name) {
    return dispatcherUuid ? (
      <DispatcherPageLink dispatcherUuid={dispatcherUuid} name={name} className={className} />
    ) : (
      <span className={cn("truncate text-sm", className)}>{name}</span>
    );
  }

  return (
    <span className={cn("text-sm text-label-tertiary", className)} aria-label="Unassigned">
      —
    </span>
  );
}
