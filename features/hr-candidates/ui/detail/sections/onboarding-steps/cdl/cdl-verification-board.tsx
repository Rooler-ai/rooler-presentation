"use client";

import { useState, type ReactNode } from "react";

import type { CdlVerificationRead, StepRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showInfoToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconRefreshCw, IconSend01 } from "@/shared/ui/icons";

import { useCandidateCdlVerificationActions } from "../../../../../hooks/use-candidate-cdl-verification-actions";
import { openSlotDocument } from "../../../../../hooks/use-candidate-document-slot";
import { cdlDocKindLabel, describeCdlPhotoRequest } from "../../../../../lib/cdl-verification";
import { StepReasonDialog } from "../step-reason-dialog";
import { StepBodyBlock, StepBodyDivider } from "../step-body-parts";
import { CdlComparisonTable } from "./cdl-comparison-table";

/** The step bodies' 36px, 12px-radius buttons. */
const ACTION_CLASS = "h-9 gap-1.5 rounded-xl px-3";

/** A text action under a tile or a request line — link blue, as the bodies draw them. */
const TextAction = ({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="self-start rounded-sm text-sm/5 font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
  >
    {children}
  </button>
);

/** A title over its tertiary line — the frame's "Identity mismatch" pair. */
const Headline = ({ title, detail }: { title: string; detail?: string }) => (
  <div>
    <p className="text-sm/5 font-semibold text-label">{title}</p>
    {detail ? <p className="text-sm/5 font-medium text-label-tertiary">{detail}</p> : null}
  </div>
);

export interface CdlVerificationBoardProps {
  candidateUuid: string;
  board: CdlVerificationRead;
  /** The `cdl_verification` step — it names who overrode it. */
  step: StepRead;
  readOnly: boolean;
}

/**
 * The expanded CDL verification step (Figma 5402:98566, contract
 * docs/guides/hr/05-cdl-verification.md): what blocks the match (or the
 * board's chip when nothing does), the override banner, the comparison of
 * the application with each photo, the server's note, the upload tiles, the
 * open photo requests, then Request front and back photos / Re-run check /
 * Override and mark complete.
 */
export const CdlVerificationBoard = ({
  candidateUuid,
  board,
  step,
  readOnly,
}: CdlVerificationBoardProps) => {
  const canUpdate = useCan(PERMISSIONS.HIRING_CASE_UPDATE) && !readOnly;
  const canOverride = useCan(PERMISSIONS.HIRING_CASE_OVERRIDE) && !readOnly;
  const canViewUploads = useCan(PERMISSIONS.HIRING_DOCUMENT_READ);
  const { rerun, requestPhotos, cancelRequest, override, undoOverride } =
    useCandidateCdlVerificationActions(candidateUuid);
  const [overrideOpen, setOverrideOpen] = useState(false);

  const blockers = board.match?.blockers ?? [];
  const openRequests = board.open_requests ?? [];
  const settled = board.state === "done" || board.state === "overridden";
  const overriddenBy = step.status === "overridden" ? step.overridden_by?.full_name : undefined;

  const viewUpload = (documentUuid: string) => {
    openSlotDocument(documentUuid, "view").catch((error: unknown) =>
      showApiErrorToast(error, "Couldn't open this upload."),
    );
  };

  const runRerun = () =>
    rerun.mutate(undefined, {
      onSuccess: (result) => {
        const message = result.message ?? (result.queued ? null : "Re-checked just now.");
        if (!message) return;
        if (result.queued) showInfoToast(message);
        else showSuccessToast(message);
      },
      onError: (error) => showApiErrorToast(error, "Couldn't re-run the check."),
    });

  const runRequestPhotos = () =>
    requestPhotos.mutate(undefined, {
      onSuccess: (result) => showSuccessToast(describeCdlPhotoRequest(result)),
      onError: (error) => showApiErrorToast(error, "Couldn't request the photos."),
    });

  const runCancelRequest = (requestUuid: string) =>
    cancelRequest.mutate(requestUuid, {
      onSuccess: () => showSuccessToast("Request cancelled."),
      onError: (error) => showApiErrorToast(error, "Couldn't cancel the request."),
    });

  const runOverride = (reason: string) =>
    override.mutate(reason, {
      onSuccess: () => setOverrideOpen(false),
      onError: (error) => showApiErrorToast(error, "Couldn't override the CDL check."),
    });

  const runUndo = () =>
    undoOverride.mutate(undefined, {
      onError: (error) => showApiErrorToast(error, "Couldn't undo the override."),
    });

  const showRequest = canUpdate && !settled;
  const showRerun = canUpdate && !settled && board.uploads.length > 0;
  const showOverride = canOverride && !settled;

  return (
    <>
      <StepBodyBlock className="gap-1">
        {blockers.length > 0 ? (
          <div className="flex flex-col gap-2">
            {blockers.map((blocker) => (
              <Headline key={blocker.code} title={blocker.title} detail={blocker.detail} />
            ))}
          </div>
        ) : (
          <Headline title={board.chip} />
        )}

        {board.override ? (
          <div className="my-1 flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-3">
            <div className="min-w-0">
              <p className="text-sm/5 font-semibold text-accent-orange">
                Overridden
                {overriddenBy ? ` by ${overriddenBy}` : ""}
                {board.override.overridden_at
                  ? ` on ${formatDate(board.override.overridden_at)}`
                  : ""}
              </p>
              <p className="text-sm/5 font-medium text-label-secondary">{board.override.reason}</p>
            </div>
            {canOverride ? (
              <Button
                variant="outline"
                className={ACTION_CLASS}
                disabled={undoOverride.isPending}
                onClick={runUndo}
              >
                Undo
              </Button>
            ) : null}
          </div>
        ) : null}

        {board.match && board.match.rows.length > 0 ? (
          <CdlComparisonTable match={board.match} />
        ) : null}
        <p className="text-sm/5 font-medium text-label-tertiary">{board.note}</p>
      </StepBodyBlock>

      {board.uploads.length > 0 || openRequests.length > 0 ? (
        <>
          <StepBodyDivider />
          <StepBodyBlock className="gap-3">
            {board.uploads.length > 0 ? (
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {board.uploads.map((upload, i) => (
                  <li
                    key={upload.document_uuid}
                    className="flex flex-col gap-1 rounded-xl border border-line bg-surface px-3 py-2"
                  >
                    <p className="text-sm/5 font-semibold text-label">Upload {i + 1}</p>
                    <p className="text-sm/5 font-medium text-label-tertiary">{upload.note}</p>
                    {canViewUploads ? (
                      <TextAction onClick={() => viewUpload(upload.document_uuid)}>
                        View upload {i + 1}
                      </TextAction>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}

            {openRequests.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {openRequests.map((request) => (
                  <li
                    key={request.request_uuid}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
                  >
                    <span className="text-sm/5 font-medium text-label">
                      {cdlDocKindLabel(request.doc_kind)} requested{" "}
                      {formatDate(request.requested_at)}
                      {request.channels.length > 0 ? (
                        <span className="text-label-tertiary">
                          {" "}
                          · {request.channels.join(", ")}
                        </span>
                      ) : null}
                    </span>
                    {canUpdate ? (
                      <TextAction
                        onClick={() => runCancelRequest(request.request_uuid)}
                        disabled={cancelRequest.isPending}
                      >
                        Cancel request
                      </TextAction>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </StepBodyBlock>
        </>
      ) : null}

      {showRequest || showRerun || showOverride ? (
        <>
          <StepBodyDivider />
          <StepBodyBlock>
            <div className="flex flex-wrap items-start gap-2">
              {showRequest ? (
                <Button
                  className={ACTION_CLASS}
                  disabled={requestPhotos.isPending}
                  onClick={runRequestPhotos}
                >
                  <IconSend01 className="size-4" aria-hidden="true" />
                  Request front and back photos
                </Button>
              ) : null}
              {showRerun ? (
                <Button
                  variant="outline"
                  className={ACTION_CLASS}
                  disabled={rerun.isPending}
                  onClick={runRerun}
                >
                  <IconRefreshCw className="size-4" aria-hidden="true" />
                  Re-run check
                </Button>
              ) : null}
              {showOverride ? (
                <Button
                  variant="outline"
                  className={cn(ACTION_CLASS, "text-accent-orange")}
                  onClick={() => setOverrideOpen(true)}
                >
                  Override and mark complete
                </Button>
              ) : null}
            </div>
          </StepBodyBlock>
        </>
      ) : null}

      <StepReasonDialog
        open={overrideOpen}
        onOpenChange={setOverrideOpen}
        title="Override and mark complete"
        description="The CDL step is marked complete. The mismatch stays on the record with your reason."
        minLength={10}
        placeholder="Checked the original license in person on…"
        confirmLabel="Override and mark complete"
        isPending={override.isPending}
        onConfirm={runOverride}
      />
    </>
  );
};
