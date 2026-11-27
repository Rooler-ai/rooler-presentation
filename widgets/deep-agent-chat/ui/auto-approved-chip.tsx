"use client";

import type { DeepAutoApprovedAction } from "@/features/deep-agent";
import { IconCheck } from "@/shared/ui/icons";

/**
 * A gated call that ran without asking (`ai.action.auto_approved`) — the person
 * allowed the tool earlier: one quiet line with its summary, in place of a card.
 */
export function AutoApprovedChips({ actions }: { actions: DeepAutoApprovedAction[] }) {
  if (actions.length === 0) return null;
  return (
    <div className="flex flex-col items-start gap-1.5">
      {actions.map((action, index) => (
        <span
          key={action.toolCallId ?? `${action.tool}-${index}`}
          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface-secondary px-2.5 py-1 text-xs/4 text-label-secondary"
        >
          <IconCheck className="size-3.5 shrink-0 text-primary" />
          <span className="truncate">Ran automatically: {action.summary}</span>
        </span>
      ))}
    </div>
  );
}
