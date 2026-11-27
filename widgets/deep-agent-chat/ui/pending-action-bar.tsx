"use client";

/**
 * The approval of a paused run (`ai.action.pending`), docked over the composer — the one
 * place a question waits for the user, so it cannot scroll away with the thread. Drawn
 * like the composer card it sits on (24px radius, `shadow-composer`): one sentence saying
 * what the agent is about to do ("Rooler wants to send an email to … Do you approve this
 * action?", `approval-phrase.ts`) and Reject / Accept. No tool name, no JSON — the reply
 * in the thread keeps the trace (`PendingActionStatus`).
 *
 * It unfolds from the composer's top edge and folds back into it on the composer's own
 * spring (`LAYOUT_SPRING`). Several waiting at once (two replies paused): the oldest
 * shows, with "1 of 2"; the next takes its place once it is answered. An answered one leaves at once — its run stays
 * `pending` until `ai.run.resumed`, so the decision is recorded in `pending-decisions.ts`.
 *
 * Next to Accept: "Allow for this session" / "Always allow" — Accept, and let later
 * calls of the tool run without asking (the backend still checks each one). Offered per
 * `allow_options` (`allowChoices`); what was actually recorded comes back as `allowed`
 * and is what the reply in the thread says afterwards.
 *
 * The backend's `actions` payload is untyped (`unknown`), so it is read defensively —
 * see `describePendingActions`. Any tool renders: an unknown one says `run "<tool name>"`.
 *
 * With several companies in the chat a create tool called without a company is followed,
 * after Accept, by the agent asking which company and a second approval for the same
 * run — the bar says so, and that picking one company in the chat avoids it.
 */

import { useCallback, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/shared/lib/cn";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { useKnownAccessibleCompanies, type CompanyChoiceRow } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Shimmer } from "@/shared/ui/components/ai-elements/shimmer";
import {
  useDeepConversationRuns,
  useResumeDeepPendingMutation,
  type DeepAgentRunBuffer,
  type DeepAllowOptions,
  type DeepAllowScope,
  useDeepAgentScope,
} from "@/features/deep-agent";
import { ALLOW_LABEL, allowChoices } from "../lib/allow-choices";
import { approvalPhrase, needsCompanyChoice } from "../lib/approval-phrase";
import { LAYOUT_SPRING } from "../lib/chat-motion";
import { describePendingActions } from "../lib/describe-pending-actions";
import { useElementHeight } from "../lib/use-element-height";
import {
  readPendingDecision,
  recordPendingDecision,
  usePendingDecisionsVersion,
} from "../lib/pending-decisions";

/** Shown under the sentence when the approval will be followed by a company question. */
const SECOND_APPROVAL_HINT =
  "Riley will ask which company to use, then for a second approval. Pick one company in the chat to approve once.";

const CARD = "w-full rounded-3xl border border-line bg-surface px-4 py-3 shadow-composer";

/** The runs of this thread waiting for the user, oldest first, minus the ones answered. */
function useWaitingRuns(conversationUuid: string): DeepAgentRunBuffer[] {
  const { runBuffers } = useDeepConversationRuns(conversationUuid);
  const version = usePendingDecisionsVersion();
  return useMemo(
    () =>
      runBuffers.filter(
        (buffer) => buffer.status === "pending" && !readPendingDecision(buffer.pendingUuid),
      ),
    // `version` re-reads the decisions when one is recorded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [runBuffers, version],
  );
}

export function PendingActionBar({
  conversationUuid,
  className,
}: {
  conversationUuid: string;
  className?: string;
}) {
  const waiting = useWaitingRuns(conversationUuid);
  const reduceMotion = useReducedMotion();
  const current = waiting[0];
  // The bar unfolds from the composer's top edge and folds back into it on the composer's
  // own spring: the outer box animates to the measured height of what is inside (0 when
  // nothing waits), so a taller next card grows it the same way. Clipped only while it
  // moves — at rest the card's shadow must not be cut off.
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  const contentHeight = useElementHeight(content);
  const open = Boolean(current) && contentHeight > 0;
  const [moving, setMoving] = useState(false);
  const spring = reduceMotion ? { duration: 0 } : LAYOUT_SPRING;

  return (
    <motion.div
      initial={false}
      animate={{ height: open ? contentHeight : 0, opacity: open ? 1 : 0 }}
      transition={spring}
      onAnimationStart={() => setMoving(true)}
      onAnimationComplete={() => setMoving(false)}
      style={{ overflow: moving || !open ? "hidden" : "visible" }}
    >
      <div ref={setContent} className="relative">
        {/* The next approval takes the place of the answered one: the old card fades out
            over it while the box springs to the new card's height. */}
        <AnimatePresence initial={false} mode="popLayout">
          {current && (
            <motion.div
              key={current.pendingUuid ?? current.runUuid}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.15, ease: "easeOut" }}
              className={cn("w-full", className)}
            >
              {current.pendingUuid ? (
                <ApprovalCard
                  conversationUuid={conversationUuid}
                  pendingUuid={current.pendingUuid}
                  actions={current.pendingActions}
                  allowOptions={current.pendingAllowOptions}
                  position={waiting.length > 1 ? `1 of ${waiting.length}` : undefined}
                />
              ) : (
                // The pause arrived without its action (rare): nothing to answer yet.
                <div className={CARD} aria-live="polite">
                  <Shimmer className="text-sm/5">Waiting for your approval…</Shimmer>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function ApprovalCard({
  conversationUuid,
  pendingUuid,
  actions,
  allowOptions,
  position,
}: {
  conversationUuid: string;
  pendingUuid: string;
  actions: unknown;
  /** The pending action's `allow_options`. */
  allowOptions?: DeepAllowOptions;
  /** "1 of 2" when several approvals wait. */
  position?: string;
}) {
  const resumeMutation = useResumeDeepPendingMutation(conversationUuid);
  const { name, tools, params, description } = describePendingActions(actions);
  const choices = allowChoices(tools, allowOptions);
  // The chat's one company, or `null` when it reads several.
  const { singleCompanyUuid: singleCompanyId } = useDeepAgentScope();
  // `MeCompany` rows — typed as chooser rows so the name can be read.
  const companies: readonly CompanyChoiceRow[] | undefined = useKnownAccessibleCompanies();
  const companyNameOf = useCallback(
    (uuid: string) =>
      companies?.find((company) => company.uuid.toLowerCase() === uuid.toLowerCase())?.name ??
      undefined,
    [companies],
  );
  const secondApproval = needsCompanyChoice(name, params, singleCompanyId !== null);

  const decide = (decision: "approve" | "reject", allow?: DeepAllowScope) =>
    resumeMutation.mutate(
      { pendingUuid, data: allow ? { decision, allow } : { decision } },
      {
        onSuccess: (response) => {
          if (decision === "reject") {
            recordPendingDecision(pendingUuid, "rejected");
            return;
          }
          // The backend may record less than asked (`always` → `session` for a risky tool).
          const recorded = Object.values(response.allowed ?? {});
          recordPendingDecision(
            pendingUuid,
            recorded.includes("always")
              ? "approved-always"
              : recorded.includes("session")
                ? "approved-for-session"
                : "approved",
          );
        },
        onError: (error) =>
          showApiErrorToast(
            error,
            decision === "approve"
              ? "Couldn't accept — please try again."
              : "Couldn't reject — please try again.",
          ),
      },
    );

  return (
    <div
      role="group"
      aria-label="Action waiting for your approval"
      aria-live="polite"
      className={cn(CARD, "flex flex-col gap-3")}
    >
      <div className="flex flex-col gap-1">
        {position && <span className="text-xs/4 font-medium text-label-tertiary">{position}</span>}
        {/* The sentence can run long (a step-by-step plan, a list of shops) — capped at a
            fixed height and scrollable in place, rather than growing the docked bar without
            limit. */}
        <p className="max-h-32 overflow-y-auto text-sm/5 font-medium whitespace-pre-line text-label">
          {approvalPhrase(name, params, description, companyNameOf)}
        </p>
        {secondApproval && <p className="text-xs/4 text-label-secondary">{SECOND_APPROVAL_HINT}</p>}
      </div>
      <Can permission={PERMISSIONS.AI_CHAT}>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={resumeMutation.isPending}
            onClick={() => decide("reject")}
            className="h-9 rounded-xl border-line bg-surface px-4 text-sm font-medium text-label"
          >
            Reject
          </Button>
          {choices.map((scope) => (
            <Button
              key={scope}
              type="button"
              variant="outline"
              disabled={resumeMutation.isPending}
              onClick={() => decide("approve", scope)}
              className="h-9 rounded-xl border-line bg-surface px-3 text-sm font-medium text-label"
            >
              {ALLOW_LABEL[scope]}
            </Button>
          ))}
          <Button
            type="button"
            disabled={resumeMutation.isPending}
            onClick={() => decide("approve")}
            className="h-9 rounded-xl px-4 text-sm font-medium"
          >
            Accept
          </Button>
        </div>
      </Can>
    </div>
  );
}
