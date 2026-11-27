"use client";

import { useCallback } from "react";

import type { ComplianceItemRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { copyToClipboardWithToast, kanbanToneBadgeClass, ReportingBoundary } from "@/shared/ui";
import { DropdownMenuItem } from "@/shared/ui/components/dropdown-menu";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  KanbanCardDialog,
  KanbanCardDialogField,
  KanbanCardDialogLayout,
  KanbanCardDialogProperty as Property,
  KanbanCardDialogRailSection,
  KanbanCardDialogSection,
  KanbanCardDialogSpinner,
  KanbanCardDialogTextBlock,
} from "@/shared/ui/kanban-card-dialog";

import { useComplianceItemParam } from "../hooks/use-compliance-item-param";
import { useComplianceItem } from "../hooks/use-compliance-queries";
import { complianceScopeChip, complianceWhen } from "../lib/board";
import {
  COMPLIANCE_COLUMN_META,
  COMPLIANCE_COLUMN_TONE,
  complianceItemColumnId,
} from "../lib/board-columns";

import { ComplianceItemActions } from "./compliance-item-actions";
import {
  ComplianceDueLabel,
  ComplianceItemText,
  ComplianceOwnerField,
  ComplianceRuleList,
  ComplianceScopeChip,
} from "./compliance-item-body";
import { ComplianceItemTimeline } from "./compliance-item-timeline";

/** A chip beside the dialog's title — the task dialog's. */
const titleChipClass =
  "flex h-6 max-w-40 min-w-0 items-center gap-1 rounded-lg border border-line px-1.5 text-xs font-medium text-label-secondary";

/** The item's column on the board as a coloured pill; a resolved item's is green. */
function BucketPill({ item }: { item: ComplianceItemRead }) {
  const column = complianceItemColumnId(item);
  const resolved = Boolean(item.resolved_at);
  return (
    <span
      className={cn(
        "inline-flex h-6 w-fit max-w-full items-center truncate rounded-full px-2 text-xs font-semibold",
        kanbanToneBadgeClass(resolved ? "green" : COMPLIANCE_COLUMN_TONE[column]),
      )}
    >
      {resolved ? "Resolved" : COMPLIANCE_COLUMN_META[column].label}
    </span>
  );
}

/** One item laid out like a board task: its text, what to do, Comments / Activity; the rail. */
function ComplianceItemDetail({
  item,
  onNextItem,
}: {
  item: ComplianceItemRead;
  onNextItem: (next: ComplianceItemRead) => void;
}) {
  const rules = item.rules ?? [];
  const resolved = Boolean(item.resolved_at);
  const hasText = Boolean(item.text) || (item.facts ?? []).length > 0;

  return (
    <KanbanCardDialogLayout
      rail={
        <KanbanCardDialogRailSection grow>
          <Property label="Status">
            <BucketPill item={item} />
          </Property>
          <Property label="Due" top>
            {item.due_label ? (
              <ComplianceDueLabel item={item} className="text-sm whitespace-normal" />
            ) : (
              <span className="text-label-secondary">No due date</span>
            )}
          </Property>
          <Property label="Owner">
            <ComplianceOwnerField item={item} />
          </Property>
          <Property label="Raised">{complianceWhen(item.raised_at)}</Property>
          {resolved && item.resolved_at ? (
            <Property label="Resolved" top={Boolean(item.resolution)}>
              <span className="flex flex-col">
                {complianceWhen(item.resolved_at)}
                {item.resolution ? (
                  <span className="text-xs text-label-secondary">
                    {item.resolution.replace(/_/g, " ")}
                  </span>
                ) : null}
              </span>
            </Property>
          ) : null}
        </KanbanCardDialogRailSection>
      }
    >
      <KanbanCardDialogTextBlock>
        <KanbanCardDialogField label="Title">{item.title}</KanbanCardDialogField>
        <KanbanCardDialogField label={complianceScopeChip(item.scope)}>
          <span className="flex min-w-0 flex-wrap items-center gap-2">
            <ComplianceScopeChip scope={item.scope} />
            <span className="min-w-0 wrap-break-word">{item.subject.label}</span>
          </span>
        </KanbanCardDialogField>
      </KanbanCardDialogTextBlock>

      {hasText ? (
        <KanbanCardDialogSection title="Details">
          <ComplianceItemText item={item} />
        </KanbanCardDialogSection>
      ) : null}

      {rules.length > 0 ? (
        <KanbanCardDialogSection title="Rules">
          <ComplianceRuleList rules={rules} />
        </KanbanCardDialogSection>
      ) : null}

      {resolved ? null : (
        <KanbanCardDialogSection title="Actions">
          <ComplianceItemActions item={item} onNextItem={onNextItem} />
        </KanbanCardDialogSection>
      )}

      <ComplianceItemTimeline itemUuid={item.uuid} />
    </KanbanCardDialogLayout>
  );
}

export interface ComplianceItemDialogProps {
  /**
   * Also told about the item an action leads to (the board outlines it);
   * the dialog itself already follows it.
   */
  onNextItem?: (next: ComplianceItemRead) => void;
}

/**
 * One compliance item in the board-card dialog (the shared `KanbanCardDialog`,
 * the task board's), keyed by `?item=<uuid>` (`useComplianceItemParam`):
 * `GET /compliance/items/{uuid}` (open or resolved; `compliance:read`), filled
 * from the cached list row until it lands. Every action of the item runs here.
 * After an action the dialog shows the item the server returned — the same one
 * changed, or the new one it led to (a review item) — and closes when the item
 * resolved; the action hook invalidates the compliance keys. Mount it once on
 * the board.
 */
export function ComplianceItemDialog({ onNextItem }: ComplianceItemDialogProps) {
  const [itemUuid, setItemUuid] = useComplianceItemParam();
  const detail = useComplianceItem(itemUuid);
  const item = itemUuid && detail.data?.uuid === itemUuid ? detail.data : null;

  const handleNextItem = useCallback(
    (next: ComplianceItemRead) => {
      if (next.resolved_at) setItemUuid(null);
      else if (next.uuid !== itemUuid) setItemUuid(next.uuid);
      onNextItem?.(next);
    },
    [itemUuid, onNextItem, setItemUuid],
  );

  const close = () => setItemUuid(null);

  return (
    <KanbanCardDialog
      open={Boolean(itemUuid)}
      onClose={close}
      loaded={Boolean(item)}
      title="Compliance item"
      titleAddon={
        item ? (
          <span className={titleChipClass}>
            <span className="truncate">{complianceScopeChip(item.scope)}</span>
          </span>
        ) : null
      }
      menu={
        item ? (
          <DropdownMenuItem
            onSelect={() => void copyToClipboardWithToast(window.location.href, "Link")}
          >
            Copy link
          </DropdownMenuItem>
        ) : undefined
      }
    >
      {item ? (
        <ReportingBoundary name="safety-compliance-item-detail" variant="compact">
          <ComplianceItemDetail key={item.uuid} item={item} onNextItem={handleNextItem} />
        </ReportingBoundary>
      ) : detail.isError ? (
        <CompactErrorFallback
          message="The compliance item couldn’t load."
          onRetry={() => void detail.refetch()}
        />
      ) : itemUuid && !detail.isFetching ? (
        <p className="py-10 text-center text-sm text-label-secondary">
          This item isn’t on the board any more.
        </p>
      ) : (
        <KanbanCardDialogSpinner />
      )}
    </KanbanCardDialog>
  );
}
