"use client";

import { useState } from "react";

import type { NextStepRead, TaskRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  IconArrowNarrowUpRight,
  IconArrowRight,
  IconCheckCircle,
  IconLink03,
  IconStar06,
  IconUpload01,
} from "@/shared/ui/icons";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { useRunTaskAgent } from "../hooks/use-run-task-agent";
import { useTaskActionMutation } from "../hooks/use-task-mutations";
import {
  actionRequestBody,
  stepAction,
  stepDocumentSlot,
  stepDocumentsPath,
  stepExternalUrl,
  stepOpensPage,
  stepRecord,
  taskRecordPath,
} from "../model";
import { TaskTransitionDialog } from "./task-transition-dialog";

const actionClass =
  "flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2 text-xs font-medium text-label hover:bg-surface-secondary";

function StepTick({ done }: { done: boolean }) {
  return done ? (
    <IconCheckCircle className="size-4 shrink-0 text-accent-green" aria-label="Done" />
  ) : (
    <span aria-label="To do" className="size-4 shrink-0 rounded-full border-[1.5px] border-line" />
  );
}

/** A step's own action, by its kind; `null` when it has nothing to open or run. */
function StepAction({
  step,
  canAct,
  canAsk,
  onRun,
  running,
}: {
  step: NextStepRead;
  canAct: boolean;
  /** `ai:chat` — an `ask_ai` step starts the agent on the card. */
  canAsk: boolean;
  /** Runs the step: its endpoint (`call_action`) or the agent with its prompt (`ask_ai`). */
  onRun: () => void;
  running: boolean;
}) {
  switch (step.kind) {
    case "upload_document": {
      // The slot lives on its record's Documents tab — the upload happens there.
      const slot = stepDocumentSlot(step);
      const href = slot ? stepDocumentsPath(slot) : null;
      return href ? (
        <ScopedLink href={href} className={actionClass}>
          <IconUpload01 className="size-3.5 shrink-0" aria-hidden />
          Upload
        </ScopedLink>
      ) : null;
    }
    case "call_action": {
      // A lesson's result is recorded in its own dialog (real inputs, not the generic form).
      const page = stepOpensPage(step);
      if (page) {
        return (
          <ScopedLink href={page} className={actionClass}>
            <IconArrowNarrowUpRight className="size-3.5 shrink-0" aria-hidden />
            Open
          </ScopedLink>
        );
      }
      return canAct && stepAction(step) ? (
        <button type="button" className={actionClass} onClick={onRun} disabled={running}>
          {running ? (
            <Spinner className="size-3.5" />
          ) : (
            <IconArrowRight className="size-3.5 shrink-0" aria-hidden />
          )}
          Do it
        </button>
      ) : null;
    }
    case "open_record": {
      const record = stepRecord(step);
      const href = record ? taskRecordPath(record.ownerType, record.ownerUuid) : null;
      return href ? (
        <ScopedLink href={href} className={actionClass}>
          <IconArrowNarrowUpRight className="size-3.5 shrink-0" aria-hidden />
          Open
        </ScopedLink>
      ) : null;
    }
    case "ask_ai":
      // The agent gets the card plus the step's prompt; the chat opens on its answer.
      return canAsk && step.prompt?.trim() ? (
        <button
          type="button"
          className={actionClass}
          title={step.prompt}
          onClick={onRun}
          disabled={running}
        >
          {running ? (
            <Spinner className="size-3.5" />
          ) : (
            <IconStar06 className="size-3.5 shrink-0" aria-hidden />
          )}
          Ask
        </button>
      ) : null;
    case "external_link": {
      const url = stepExternalUrl(step);
      return url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className={actionClass}>
          <IconLink03 className="size-3.5 shrink-0" aria-hidden />
          Open
        </a>
      ) : null;
    }
    default:
      // A kind this build does not know yet: the label alone.
      return null;
  }
}

export interface TaskNextStepsProps {
  task: Pick<TaskRead, "uuid" | "next_steps" | "company">;
  /** `task:update` — runs `call_action` steps. Links are open to everyone who sees the task. */
  canAct: boolean;
  className?: string;
}

/**
 * A typed task's "Next steps" (`TaskRead.next_steps`), in order, each with its
 * tick and its action: upload into the slot (on the record's page), run the
 * record's own endpoint (asking for its `requires` first), open the record,
 * hand the card to the agent with the step's prompt (the chat opens on it),
 * open an outside link. The backend ticks a step once its
 * fact is true — never the person. Renders nothing without steps.
 */
export function TaskNextSteps({ task, canAct, className }: TaskNextStepsProps) {
  const steps = task.next_steps ?? [];
  const action = useTaskActionMutation();
  const askAgent = useRunTaskAgent();
  const canAsk = useCan(PERMISSIONS.AI_CHAT);
  /* The `call_action` step whose form is open. */
  const [formStep, setFormStep] = useState<NextStepRead | null>(null);
  const formAction = formStep ? stepAction(formStep) : null;

  if (steps.length === 0) return null;

  const run = (step: NextStepRead) => {
    if (step.kind === "ask_ai") {
      askAgent.mutate({ task, message: step.prompt });
      return;
    }
    const target = stepAction(step);
    if (!target) return;
    if (target.requires.length > 0) {
      setFormStep(step);
      return;
    }
    action.mutate(
      { taskUuid: task.uuid, method: target.method, path: target.path, body: {} },
      { onError: (error) => showApiErrorToast(error, `Could not ${step.label.toLowerCase()}.`) },
    );
  };

  return (
    <section
      aria-label="Next steps"
      className={cn("flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3", className)}
    >
      <h3 className="text-sm font-semibold text-label">Next steps</h3>
      <ol className="flex flex-col gap-1.5">
        {steps.map((step) => {
          const done = Boolean(step.done);
          return (
            <li key={step.key} className="flex min-h-7 items-center gap-2">
              <StepTick done={done} />
              <span
                className={cn(
                  "min-w-0 flex-1 truncate text-sm",
                  done ? "text-label-tertiary line-through" : "text-label",
                )}
                title={step.label}
              >
                {step.label}
              </span>
              {done ? null : (
                <StepAction
                  step={step}
                  canAct={canAct}
                  canAsk={canAsk}
                  onRun={() => run(step)}
                  running={
                    step.kind === "ask_ai"
                      ? askAgent.isPending && askAgent.variables?.message === step.prompt
                      : action.isPending && action.variables?.path === step.path
                  }
                />
              )}
            </li>
          );
        })}
      </ol>
      <TaskTransitionDialog
        open={formStep !== null}
        title={formStep?.label ?? "Next step"}
        requires={formAction?.requires ?? []}
        actionPath={formAction?.path}
        submitLabel={formStep?.label ?? "Send"}
        failureMessage={`Could not ${formStep?.label.toLowerCase() ?? "do that"}.`}
        submit={(values) =>
          formAction
            ? action.mutateAsync({
                taskUuid: task.uuid,
                method: formAction.method,
                path: formAction.path,
                body: actionRequestBody(values),
              })
            : Promise.resolve()
        }
        onDone={() => setFormStep(null)}
        onCancel={() => setFormStep(null)}
      />
    </section>
  );
}
