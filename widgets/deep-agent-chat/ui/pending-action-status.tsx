"use client";

/**
 * What a paused reply shows in the thread. The question itself and its Reject / Accept
 * live over the composer (`PendingActionBar`); here the reply only keeps the trace:
 *
 * - for users, one quiet line — "Waiting for your approval…" while it waits, then
 *   "Accepted" (with the standing approval, if one was recorded) / "Rejected" until the
 *   run resumes;
 * - where tool calls show as cards (debug mode, or `SHOW_TOOL_CALLS_TO_EVERYONE`), the
 *   "Awaiting Approval" tool card (Figma 4769:96468), open, with its parameters — the
 *   chip turns Pending after Accept and Denied after Reject.
 */

import { Shimmer } from "@/shared/ui/components/ai-elements/shimmer";
import { toolCardName } from "../lib/connected-app-tool";
import { describePendingActions } from "../lib/describe-pending-actions";
import { usePendingDecision, type PendingDecision } from "../lib/pending-decisions";
import type { ToolCallStatus } from "../lib/tool-call-status";
import { ToolCallCard, ToolCallSection } from "./tool-call-card";

const WAITING_PHRASE = "Waiting for your approval…";

/** After Accept the call runs (until the resumed run replaces this card); Reject denies it. */
const CHIP_BY_DECISION: Record<PendingDecision | "requested", ToolCallStatus> = {
  requested: "awaiting",
  approved: "pending",
  "approved-for-session": "pending",
  "approved-always": "pending",
  rejected: "denied",
};

const DECIDED_LABEL: Record<PendingDecision, string> = {
  approved: "Accepted",
  "approved-for-session": "Accepted · allowed for this session",
  "approved-always": "Accepted · always allowed",
  rejected: "Rejected",
};

export function PendingActionStatus({
  pendingUuid,
  actions,
  detailed,
}: {
  /** Absent when the pause arrived without its action. */
  pendingUuid: string | undefined;
  actions: unknown;
  /** Tool calls show as cards: the tool card with its parameters instead of the line. */
  detailed: boolean;
}) {
  const decision = usePendingDecision(pendingUuid);

  if (detailed && pendingUuid) {
    const { name, params } = describePendingActions(actions);
    return (
      <ToolCallCard
        name={toolCardName(name, params)}
        status={CHIP_BY_DECISION[decision ?? "requested"]}
        defaultOpen
      >
        <ToolCallSection label="Parameters" value={params} />
      </ToolCallCard>
    );
  }

  if (decision) {
    return <p className="text-xs/4 font-medium text-label-secondary">{DECIDED_LABEL[decision]}</p>;
  }
  return <Shimmer>{WAITING_PHRASE}</Shimmer>;
}
