"use client";

import { useState } from "react";

import type { TaskRead, TransitionRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatTaskDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { IconCheckCircle, IconStar06 } from "@/shared/ui/icons";

import { useTaskProposalMutation, useTransitionTaskMutation } from "../hooks/use-task-mutations";
import { useTaskTypes } from "../hooks/use-task-types";
import {
  closingTransitionsFrom,
  DONE_CATEGORY,
  isTypedTask,
  resolutionLine,
  stateSpec,
  transitionRequestBody,
} from "../model";
import { TaskAgentDialog } from "./task-agent-dialog";
import { TaskStateChip } from "./task-chips";
import { TaskNextSteps } from "./task-next-steps";
import { TaskTransitionDialog } from "./task-transition-dialog";

const panelClass = "flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3";

export interface TaskProposalsProps {
  task: Pick<TaskRead, "uuid" | "proposals">;
  /** `task:update` — approve / reject. Without it the proposals are listed only. */
  canDecide: boolean;
  className?: string;
}

/**
 * What a column agent proposes to do with the card, waiting for a person:
 * each with its summary and Approve / Reject. An approval runs the proposed
 * write; a rejection drops it. Renders nothing without proposals.
 */
export function TaskProposals({ task, canDecide, className }: TaskProposalsProps) {
  const decide = useTaskProposalMutation();
  const proposals = task.proposals ?? [];
  if (proposals.length === 0) return null;
  return (
    <section aria-label="Proposals" className={cn(panelClass, className)}>
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-label">
        <IconStar06 className="size-4 shrink-0 text-accent-violet" aria-hidden />
        Proposals
      </h3>
      <ul className="flex flex-col gap-2">
        {proposals.map((proposal) => {
          const busy = decide.isPending && decide.variables?.proposalUuid === proposal.uuid;
          return (
            <li
              key={proposal.uuid}
              className="flex flex-col gap-2 rounded-xl bg-surface-secondary p-2.5"
            >
              <p className="text-sm text-label">{proposal.summary}</p>
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-xs text-label-tertiary">
                  {formatTaskDateTime(proposal.created_at)}
                </span>
                {canDecide ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        decide.mutate({
                          taskUuid: task.uuid,
                          proposalUuid: proposal.uuid,
                          decision: "reject",
                        })
                      }
                    >
                      Reject
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        decide.mutate({
                          taskUuid: task.uuid,
                          proposalUuid: proposal.uuid,
                          decision: "approve",
                        })
                      }
                    >
                      Approve
                    </Button>
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export interface TaskWorkPanelProps {
  task: TaskRead;
  /** `task:update` — the transitions, the steps' actions and the proposals' decisions. */
  canUpdate: boolean;
}

/**
 * The typed part of a card's dialog, over its timeline: the state with the
 * closing transitions a person may run ("Dismiss" — each asks for what it
 * `requires`), how it closed once done, its next steps and the agent's
 * proposals, then "Ask the agent" (`ai:chat`) for any card. A `general` task
 * shows only its steps and proposals, if it has any, and the agent row.
 */
export function TaskWorkPanel({ task, canUpdate }: TaskWorkPanelProps) {
  const { data: types } = useTaskTypes();
  const transition = useTransitionTaskMutation();
  const [open, setOpen] = useState<TransitionRead | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const canAsk = useCan(PERMISSIONS.AI_CHAT);

  const typed = isTypedTask(task);
  const spec = typed ? stateSpec(types, task.type, task.state) : undefined;
  const stateLabel = typed ? (spec?.label ?? task.state_label ?? task.state ?? null) : null;
  const done = task.state_category === DONE_CATEGORY;
  const closing = typed && canUpdate && !done ? closingTransitionsFrom(types, task) : [];
  const resolution = task.resolution;

  return (
    <>
      {typed && stateLabel ? (
        <section aria-label="State" className={panelClass}>
          <div className="flex flex-wrap items-center gap-2">
            <TaskStateChip label={stateLabel} color={spec?.color} />
            {types?.[task.type]?.label ? (
              <span className="text-xs text-label-tertiary">{types[task.type]!.label}</span>
            ) : null}
            {closing.length > 0 ? (
              <span className="ml-auto flex flex-wrap gap-2">
                {closing.map((item) => (
                  <Button
                    key={item.to}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setOpen(item)}
                  >
                    {item.label}
                  </Button>
                ))}
              </span>
            ) : null}
          </div>
          {resolution ? (
            <div className="flex flex-col gap-0.5">
              <p className="flex items-center gap-1.5 text-sm text-label">
                <IconCheckCircle className="size-4 shrink-0 text-label-tertiary" aria-hidden />
                {resolutionLine(resolution)}
              </p>
              {resolution.note?.trim() ? (
                <p className="pl-5.5 text-sm whitespace-pre-line text-label-secondary">
                  {resolution.note}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
      <TaskNextSteps task={task} canAct={canUpdate} />
      <TaskProposals task={task} canDecide={canUpdate} />
      {canAsk ? (
        <section aria-label="Agent" className={cn(panelClass, "flex-row items-center")}>
          <IconStar06 className="size-4 shrink-0 text-accent-violet" aria-hidden />
          <p className="min-w-0 flex-1 text-sm text-label-secondary">
            Hand this card to an agent and talk it through in the chat.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setAskOpen(true)}>
            Ask the agent
          </Button>
          <TaskAgentDialog task={task} open={askOpen} onClose={() => setAskOpen(false)} />
        </section>
      ) : null}
      <TaskTransitionDialog
        open={open !== null}
        title={open?.label ?? "Close the task"}
        requires={open?.requires ?? []}
        offerNote
        submitLabel={open?.label ?? "Save"}
        failureMessage="Could not update the task."
        submit={(values) =>
          open
            ? transition.mutateAsync({
                taskUuid: task.uuid,
                request: transitionRequestBody(open.to, values),
              })
            : Promise.resolve()
        }
        onDone={() => setOpen(null)}
        onCancel={() => setOpen(null)}
      />
    </>
  );
}
