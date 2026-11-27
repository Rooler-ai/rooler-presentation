"use client";

import { useCallback, useState, type ReactNode } from "react";

import { httpStatusOf } from "@/shared/lib";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { HIRING_STAGE_LABEL, type HiringStage } from "@/entities/hr-pipeline";

import { useMoveCandidateMutation } from "../hooks/use-candidate-mutations";
import { MOVE_BACK_REASON_MIN_LENGTH, stageMoveKind } from "../lib/stage-move";
import { StepReasonDialog } from "./detail/sections/onboarding-steps/step-reason-dialog";
import { HireInterceptDialog } from "./hire-intercept-dialog";

export interface StageMoveRequest {
  uuid: string;
  /** For the move-back dialog's title. */
  name: string;
  /** The stage the candidate is in now. */
  from: string | null | undefined;
  to: HiringStage;
  /** The move went through. */
  onMoved?: () => void;
  /** Nothing moved (refused, cancelled, or Hired intercepted): put the UI back. */
  onReverted?: () => void;
}

/**
 * The one stage-move flow of the candidates board, the table's Stage cell and
 * the candidate page's "Move stage" (BAC-539):
 * - forward: `POST /hr/candidates/{uuid}/move`; a 409 shows the backend's own
 *   sentence ("Finish these steps first: …") and reverts;
 * - back: asks why first (`StepReasonDialog`, the backend's 3-character
 *   floor), then sends the reason; cancelling reverts;
 * - onto Hired: the Move to Active intercept, and reverts;
 * - out of Hired: refused with a toast before any request, and reverts.
 *
 * Render `dialogs` once next to the control that calls `requestMove`.
 */
export function useStageMove(): {
  requestMove: (request: StageMoveRequest) => void;
  isPending: boolean;
  dialogs: ReactNode;
} {
  const move = useMoveCandidateMutation();
  const [hireUuid, setHireUuid] = useState<string | null>(null);
  const [back, setBack] = useState<StageMoveRequest | null>(null);

  const send = useCallback(
    (request: StageMoveRequest, reason?: string) =>
      move.mutate(
        { uuid: request.uuid, stage: request.to, reason },
        {
          onSuccess: () => {
            showSuccessToast(
              reason
                ? `${request.name} moved back to ${HIRING_STAGE_LABEL[request.to]}.`
                : `${request.name} moved to ${HIRING_STAGE_LABEL[request.to]}.`,
            );
            setBack(null);
            request.onMoved?.();
          },
          onError: (error) => {
            showApiErrorToast(error, "Couldn't move the candidate");
            // A move back refused for its reason (422) keeps its dialog open,
            // so the reason can be fixed; any other refusal (409 — the case
            // moved on) can't be fixed there, so the dialog closes and reverts.
            if (reason && httpStatusOf(error) === 422) return;
            setBack(null);
            request.onReverted?.();
          },
        },
      ),
    [move],
  );

  const requestMove = useCallback(
    (request: StageMoveRequest) => {
      switch (stageMoveKind(request.from, request.to)) {
        case "none":
          request.onReverted?.();
          return;
        case "locked":
          showErrorToast(`${request.name} is already hired and can't be moved to another stage.`);
          request.onReverted?.();
          return;
        case "hire":
          setHireUuid(request.uuid);
          request.onReverted?.();
          return;
        case "back":
          setBack(request);
          return;
        case "forward":
          send(request);
      }
    },
    [send],
  );

  const cancelBack = () => {
    if (move.isPending) return;
    back?.onReverted?.();
    setBack(null);
  };

  const dialogs = (
    <>
      {back ? (
        <StepReasonDialog
          open
          onOpenChange={(open) => {
            if (!open) cancelBack();
          }}
          title={`Move ${back.name} back to ${HIRING_STAGE_LABEL[back.to]}`}
          description={`Steps already done stay done, with their results. Time in ${HIRING_STAGE_LABEL[back.to]} starts now.`}
          label="Why it moves back"
          minLength={MOVE_BACK_REASON_MIN_LENGTH}
          confirmLabel="Move back"
          isPending={move.isPending}
          onConfirm={(reason) => send(back, reason)}
        />
      ) : null}
      {hireUuid ? (
        <HireInterceptDialog open candidateUuid={hireUuid} onClose={() => setHireUuid(null)} />
      ) : null}
    </>
  );

  return { requestMove, isPending: move.isPending, dialogs };
}
