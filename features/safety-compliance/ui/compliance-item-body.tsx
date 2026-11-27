"use client";

import { SAFETY_TONE_CLASSES } from "@/entities/safety";
import { AssigneeSelect } from "@/entities/member";
import type { ComplianceItemRead, RuleChip } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, TaskPersonAvatar } from "@/shared/ui";
import { kanbanCardDialogEditableValueClass } from "@/shared/ui/kanban-card-dialog";

import { useChangeComplianceOwner } from "../hooks/use-compliance-mutations";
import { cfrChipLabel, complianceDueTone, complianceScopeChip } from "../lib/board";

/** The neutral "Driver" / "Truck" / "Trailer" / "Company" chip. */
export function ComplianceScopeChip({ scope, className }: { scope: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-md bg-surface-tertiary px-[7px] text-[11px] font-medium text-label",
        className,
      )}
    >
      {complianceScopeChip(scope)}
    </span>
  );
}

/** The backend's due label ("Overdue 22 days", "Can’t drive until accepted") in its tone. */
export function ComplianceDueLabel({
  item,
  className,
}: {
  item: Pick<ComplianceItemRead, "column" | "group" | "overdue_days" | "due_label">;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-xs font-medium whitespace-nowrap",
        SAFETY_TONE_CLASSES[complianceDueTone(item)].text,
        className,
      )}
    >
      {item.due_label}
    </span>
  );
}

/** The item's text and its facts grid, as the server words them. */
export function ComplianceItemText({ item }: { item: Pick<ComplianceItemRead, "text" | "facts"> }) {
  const facts = item.facts ?? [];
  return (
    <>
      {item.text ? <p className="text-sm/[1.45] text-label/90">{item.text}</p> : null}
      {facts.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-x-4 gap-y-1.5 rounded-lg border border-line bg-surface-tertiary px-3 py-2.5">
          {facts.map((fact) => (
            <li key={fact} className="text-[13px] font-medium text-label">
              {fact}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

/** Every rule cited, each with the backend's one-line summary written out (the item dialog). */
export function ComplianceRuleList({ rules }: { rules: readonly RuleChip[] }) {
  if (rules.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2" aria-label="Rules cited">
      {rules.map((rule) => (
        <li key={rule.cfr} className="flex flex-col gap-0.5">
          <span className="inline-flex h-[22px] w-fit max-w-full items-center truncate rounded-md border border-line bg-surface-tertiary px-2 font-mono text-[11px] whitespace-nowrap text-label">
            {cfrChipLabel(rule.cfr)}
          </span>
          {rule.summary ? (
            <span className="text-[13px] text-label-secondary">{rule.summary}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * The item's owner in the dialog's properties rail — a picker for anyone with
 * `compliance:update` (reminders follow the owner), the name otherwise.
 */
export function ComplianceOwnerField({ item }: { item: ComplianceItemRead }) {
  const canUpdate = useCan(PERMISSIONS.COMPLIANCE_UPDATE);
  const changeOwner = useChangeComplianceOwner();
  const ownerName = item.owner?.name?.trim();
  const value = ownerName ? (
    <span className="flex min-w-0 items-center gap-1.5">
      <TaskPersonAvatar name={ownerName} />
      <span className="truncate">{ownerName}</span>
    </span>
  ) : (
    <span className="text-label-secondary">Nobody yet</span>
  );
  if (!canUpdate) return value;
  return (
    <AssigneeSelect
      value={item.owner?.uuid ?? null}
      allowNone={false}
      staffOnly
      onChange={(uuid) => {
        if (!uuid || uuid === item.owner?.uuid) return;
        changeOwner.mutate(
          { itemUuid: item.uuid, ownerUuid: uuid },
          { onError: (failure) => showApiErrorToast(failure, "Couldn't change the owner.") },
        );
      }}
    >
      <button
        type="button"
        aria-label={`Owner: ${ownerName ?? "nobody"}. Change`}
        disabled={changeOwner.isPending}
        className={kanbanCardDialogEditableValueClass}
      >
        {value}
      </button>
    </AssigneeSelect>
  );
}
