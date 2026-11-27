"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringStepsCompleteStep,
  hrHiringStepsOverrideStep,
  hrHiringStepsReopenStep,
  hrHiringStepsSkipStep,
  hrHiringStepsUndoStep,
  hrHiringStepsWaiveStep,
} from "@/shared/api/generated/hr-hiring-steps/hr-hiring-steps";
import type {
  BlockerRead,
  CaseDetailRead,
  ProgressRead,
  StepKey,
  StepRead,
} from "@/shared/api/generated/models";

import { hrCandidatesKeys } from "../api/query-keys";

/**
 * A step command (docs/guides/hr/02 "Step commands"): what the recruiter does
 * to a step by hand. `override` needs a reason of 10–2000 characters, `waive` a
 * legal basis of 1–120; the rest take an optional note / reason.
 */
export type StepCommand =
  | { command: "complete"; note?: string }
  | { command: "override"; reason: string }
  | { command: "skip"; reason?: string }
  | { command: "waive"; basis: string }
  | { command: "reopen" }
  | { command: "undo" };

const runStepCommand = (caseUuid: string, stepKey: StepKey, cmd: StepCommand) => {
  switch (cmd.command) {
    case "complete":
      return hrHiringStepsCompleteStep(caseUuid, stepKey, cmd.note ? { note: cmd.note } : null);
    case "override":
      return hrHiringStepsOverrideStep(caseUuid, stepKey, { reason: cmd.reason });
    case "skip":
      return hrHiringStepsSkipStep(caseUuid, stepKey, cmd.reason ? { reason: cmd.reason } : null);
    case "waive":
      return hrHiringStepsWaiveStep(caseUuid, stepKey, { basis: cmd.basis });
    case "reopen":
      return hrHiringStepsReopenStep(caseUuid, stepKey);
    case "undo":
      return hrHiringStepsUndoStep(caseUuid, stepKey);
  }
};

/**
 * Writes a command's answer (the full step tree, blockers, progress and stage —
 * `StepCommandResult`, or the same fields of an event command's
 * `EventCommandResult`) into the cached hiring case, so the Pipeline tab
 * updates without a refetch. Use it from any mutation whose response carries
 * them.
 */
export function usePatchHiringCase(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return (patch: {
    steps?: StepRead[];
    blockers?: BlockerRead[];
    progress?: ProgressRead;
    stage?: string;
  }) =>
    queryClient.setQueryData<CaseDetailRead>(
      hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
      (current) =>
        current
          ? {
              ...current,
              ...(patch.steps ? { steps: patch.steps } : {}),
              ...(patch.blockers ? { blockers: patch.blockers } : {}),
              ...(patch.progress ? { progress: patch.progress } : {}),
              ...(patch.stage ? { stage: patch.stage } : {}),
            }
          : current,
    );
}

/**
 * Mark complete / Override / Skip / Waive / Reopen / Undo on one step of the
 * candidate's hiring case (the candidate uuid is the case uuid). The answer
 * replaces the cached step tree and blockers, and the Activity feed refetches; the caller decides what the user
 * sees on an error (`showApiErrorToast` — a 409 names the rule that refused).
 */
export function useStepCommandMutation(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const patchCase = usePatchHiringCase(candidateUuid);

  return useMutation({
    mutationFn: ({ stepKey, ...cmd }: StepCommand & { stepKey: StepKey }) =>
      runStepCommand(candidateUuid, stepKey, cmd as StepCommand),
    onSuccess: (result) => {
      patchCase(result);
      // Every command writes an audit row, so the Activity feed has a new entry.
      void queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.activity(scopeKey, candidateUuid),
      });
    },
  });
}
