"use client";

import React, { useState } from "react";

import type { StepKey } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { OutlineStatusBadge, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconCheck, IconChevronDown } from "@/shared/ui/icons";

import { useStepCommandMutation } from "../../../../hooks/use-step-command-mutation";

import type { CandidateOnboardingStep } from "../../../../model/candidate-onboarding-step";
import {
  COMPLETE_STEP_STATUSES,
  onboardingStepStatusConfig,
} from "../../../../model/onboarding-step-status-config";
import { STEP_BODIES } from "./bodies";
import { StepBodyDivider } from "./step-body-parts";

export interface CandidateOnboardingStepsSectionProps {
  /** The candidate's uuid — its hiring case uuid too. */
  candidateUuid: string;
  steps: CandidateOnboardingStep[];
  /** The case is hired or archived — bodies offer no step commands. */
  readOnly: boolean;
  isLoading: boolean;
  className?: string;
}

/**
 * "Resume" on a step put on hold by a backward stage move: `reopen` returns it
 * to its status from before the hold (`previous_status`); nothing else is
 * cleared. Needs `hiring_case:update`, what the step commands check.
 */
function ResumeStepButton({
  candidateUuid,
  stepKey,
  title,
}: {
  candidateUuid: string;
  stepKey: StepKey;
  title: string;
}) {
  const command = useStepCommandMutation(candidateUuid);
  return (
    <Button
      type="button"
      variant="outline"
      className="h-8 shrink-0 gap-1.5 rounded-[10px] px-3"
      disabled={command.isPending}
      onClick={() =>
        command.mutate(
          { command: "reopen", stepKey },
          {
            onSuccess: () => showSuccessToast(`${title} resumed.`),
            onError: (error) => showApiErrorToast(error, `Could not resume ${title}.`),
          },
        )
      }
    >
      {command.isPending ? <Spinner className="size-4" /> : null}
      Resume
    </Button>
  );
}

/**
 * One step: a 64px header row — the glyph (a check on the tertiary surface
 * once done, the step number otherwise), title and subtitle, the status pill
 * and a chevron — that opens onto the step's body on the card surface, the
 * header and each block parted by a dashed rule.
 */
const StepRow = ({
  candidateUuid,
  step,
  readOnly,
  open,
  onToggle,
}: {
  candidateUuid: string;
  step: CandidateOnboardingStep;
  readOnly: boolean;
  open: boolean;
  onToggle: () => void;
}) => {
  const status = onboardingStepStatusConfig(step.status);
  const done = COMPLETE_STEP_STATUSES.has(step.status);
  const bodyId = `onboarding-step-${step.uuid}`;
  const entry = STEP_BODIES[step.step_key];
  // A step with no body built yet is a plain row: no chevron, nothing to open.
  const expandable = Boolean(entry?.ready);
  const isOpen = open && expandable;
  const headerFlush = Boolean(entry?.flush);
  const canUpdateCase = useCan(PERMISSIONS.HIRING_CASE_UPDATE);
  const resumable = step.status === "on_hold" && !readOnly && canUpdateCase;

  return (
    <li className={cn(isOpen && "bg-surface-card")}>
      <div
        className={cn(
          "flex flex-col px-4",
          isOpen ? "py-3" : "h-16 justify-center",
          isOpen && headerFlush ? "gap-2.5" : "gap-2",
        )}
      >
        <div className="flex w-full items-center gap-2">
          <button
            type="button"
            onClick={expandable ? onToggle : undefined}
            disabled={!expandable}
            aria-expanded={expandable ? isOpen : undefined}
            aria-controls={expandable ? bodyId : undefined}
            className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-sm text-left outline-none enabled:cursor-pointer focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full border border-line",
                  // The tertiary fill marks a done row; the open row's glyph goes white.
                  done && !isOpen ? "bg-surface-tertiary" : "bg-surface",
                )}
              >
                {done ? (
                  <IconCheck className="size-5 text-primary" aria-hidden="true" />
                ) : (
                  <span className="text-sm/4.75 font-semibold text-label">{step.sequence}</span>
                )}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm/5 font-semibold text-label" title={step.title}>
                  {step.title}
                </span>
                <span
                  className="truncate text-sm/5 font-medium text-label-tertiary"
                  title={step.subtitle}
                >
                  {step.subtitle}
                </span>
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <OutlineStatusBadge label={status.label} className={status.className} />
              {expandable ? (
                <IconChevronDown
                  className={cn("size-5 text-label transition-transform", isOpen && "rotate-180")}
                  aria-hidden="true"
                />
              ) : null}
            </span>
          </button>
          {/* A sibling of the toggle, never inside it: a button can't hold a button. */}
          {resumable ? (
            <ResumeStepButton
              candidateUuid={candidateUuid}
              stepKey={step.step_key}
              title={step.title}
            />
          ) : null}
        </div>

        {isOpen && entry ? (
          <div id={bodyId} className="contents">
            {headerFlush ? null : <StepBodyDivider />}
            <entry.Body candidateUuid={candidateUuid} step={step.step} readOnly={readOnly} />
          </div>
        ) : null}
      </div>
    </li>
  );
};

/**
 * "Onboarding steps" (Figma 5348:95471 / 5388:96837): the Pipeline tab's
 * accordion of the candidate's pre-hire steps in one 16px-radius frame — one
 * row open at a time. Hidden when the candidate has no steps.
 */
export const CandidateOnboardingStepsSection = React.memo(function CandidateOnboardingStepsSection({
  candidateUuid,
  steps,
  readOnly,
  isLoading,
  className,
}: CandidateOnboardingStepsSectionProps) {
  const [openUuid, setOpenUuid] = useState<string | null>(null);

  if (!isLoading && steps.length === 0) return null;

  return (
    <section className={cn("flex flex-col gap-2 bg-surface p-3", className)}>
      <h2 className="text-lg/6 font-semibold text-label">Onboarding steps</h2>
      {isLoading ? (
        <div className="flex flex-col gap-1">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {steps.map((step) => (
            <StepRow
              key={step.uuid}
              candidateUuid={candidateUuid}
              step={step}
              readOnly={readOnly}
              open={openUuid === step.uuid}
              onToggle={() => setOpenUuid((prev) => (prev === step.uuid ? null : step.uuid))}
            />
          ))}
        </ul>
      )}
    </section>
  );
});
