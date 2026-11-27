"use client";

import { voiceCallOwnerLabel, type VoiceCallOwnerRead } from "@/entities/voice-assistant";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { EntityLink, OutlineStatusBadge } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";

export interface CallOwnerCellProps {
  owner: VoiceCallOwnerRead | null;
  /** Fleet-issue calls dial a repair shop — appended after the issue's name. */
  shopName?: string | null;
  /** Drop the owner-type pill — the call drawer shows the type in its own "Referral" cell. */
  hideType?: boolean;
  className?: string;
}

/**
 * "Placed for": the owner type as an outline pill followed, on the same
 * line, by the resolved name as a link to the owner's page where one exists (driver,
 * candidate, broker, vendor, fleet issue; `?from=` included), plain text
 * otherwise (user, contact). A legacy row with no uuid shows the pill alone;
 * no owner → "—". Same cell in the table and the detail dialog.
 */
export function CallOwnerCell({
  owner,
  shopName,
  hideType = false,
  className,
}: CallOwnerCellProps) {
  const { voiceCallOwnerHref } = useEntityDetailUrlOpeners();
  if (!owner) return <span className={cn("text-sm text-label-tertiary", className)}>—</span>;

  const href = voiceCallOwnerHref(owner.type, owner.uuid);
  const name = owner.name ?? (owner.uuid ? `${owner.uuid.slice(0, 8)}…` : null);

  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      {hideType ? null : (
        <OutlineStatusBadge
          label={voiceCallOwnerLabel(owner.type)}
          className="shrink-0 text-label-secondary"
        />
      )}
      {name ? (
        <span className="flex min-w-0 items-center gap-1 text-sm/5">
          {href ? (
            <EntityLink href={href}>{name}</EntityLink>
          ) : (
            <span className="truncate font-medium text-label">{name}</span>
          )}
          {shopName ? <span className="truncate text-label-secondary">· {shopName}</span> : null}
        </span>
      ) : hideType ? (
        <span className="text-label-tertiary">—</span>
      ) : null}
    </span>
  );
}
