"use client";

import type { ComplianceCheckRead } from "@/shared/api/generated/models";
import {
  KanbanCardLabelTags,
  KanbanCardShell,
  kanbanCardChipClass as chipClass,
} from "@/shared/ui/kanban-card";

import { cfrChipLabel } from "../lib/board";
import { evidenceCountEntries } from "../lib/board-columns";

/** Rule chips drawn by name on a card; the rest fold into "+N". */
const MAX_CARD_RULES = 1;

export interface ComplianceCheckCardProps {
  check: ComplianceCheckRead;
}

/**
 * One "Checked and fine" card (read only, opens nothing), in the task board's
 * card anatomy (`KanbanCardShell`): the check's title (its text on hover), the
 * first rule chip (+N) as labels and the evidence counts behind it
 * ("Drivers 12", "With result 12") as count chips. An item fixed today comes
 * titled "… · fixed today" by the backend.
 */
export function ComplianceCheckCard({ check }: ComplianceCheckCardProps) {
  const evidence = evidenceCountEntries(check.evidence_counts);
  const rules = (check.rules ?? []).map((rule) => cfrChipLabel(rule.cfr));
  return (
    <KanbanCardShell
      title={check.title}
      titleHint={check.text ?? undefined}
      labels={rules.length > 0 ? <KanbanCardLabelTags labels={rules} max={MAX_CARD_RULES} /> : null}
      footerStart={
        evidence.length > 0 ? (
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            {evidence.map((entry) => (
              <span key={entry.key} className={chipClass}>
                <span className="truncate">{entry.label}</span>
                <span className="text-label tabular-nums">{entry.value}</span>
              </span>
            ))}
          </div>
        ) : null
      }
    />
  );
}
