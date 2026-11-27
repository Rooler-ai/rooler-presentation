"use client";

import type { AppFleetInsuranceSchemasNoticesUnitRef as UnitRef } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { OutlineStatusBadge, ScopedLink } from "@/shared/ui";

import { noticeDue, noticeStatusLabel, noticeStatusTone, unitDisplay } from "../../lib/notices";
import { INSURANCE_TONE_PILL_CLASS } from "../../model/types";

export function NoticeStatusBadge({ status, wide }: { status: string; wide?: boolean }) {
  return (
    <OutlineStatusBadge
      label={noticeStatusLabel(status)}
      wide={wide}
      className={INSURANCE_TONE_PILL_CLASS[noticeStatusTone(status)]}
    />
  );
}

/** Truck / trailer number → its own page; plain text when the unit is gone (no uuid). */
export function NoticeUnitLink({ unit, className }: { unit: UnitRef; className?: string }) {
  const { truckPageHref, trailerPageHref } = useEntityDetailUrlOpeners();
  const label = unitDisplay(unit);
  const href = unit.uuid
    ? unit.kind === "trailer"
      ? trailerPageHref(unit.uuid)
      : truckPageHref(unit.uuid)
    : "#";

  if (href === "#") {
    return <span className={cn("truncate font-medium text-label", className)}>{label}</span>;
  }
  return (
    <ScopedLink
      href={href}
      className={cn("truncate font-medium text-label hover:underline", className)}
      onClick={(event) => event.stopPropagation()}
    >
      {label}
    </ScopedLink>
  );
}

/** The due day over its countdown — red once overdue. Closed notices show the day only. */
export function NoticeDueCell({
  dueOn,
  daysLeft,
  inline,
}: {
  dueOn: string | null | undefined;
  daysLeft: number | null | undefined;
  inline?: boolean;
}) {
  const due = noticeDue(daysLeft);
  return (
    <span className={cn("flex min-w-0", inline ? "items-baseline gap-2" : "flex-col")}>
      <span className="truncate text-sm/5 text-label">{formatDate(dueOn)}</span>
      {due ? (
        <span
          className={cn(
            "truncate text-xs/4 font-medium",
            due.overdue ? "text-accent-red" : "text-label-tertiary",
          )}
        >
          {due.text}
        </span>
      ) : null}
    </span>
  );
}
