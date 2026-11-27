"use client";

import { useState, type ReactNode } from "react";

import type { PevRequestRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { IconEdit02, IconEye, IconPhone } from "@/shared/ui/icons";

import {
  previewPevForm,
  usePevRequestCommand,
  type PevRequestCommand,
} from "../../../../hooks/use-candidate-pev-actions";
import { pevCallReminderLine } from "../../../../lib/pev-call";
import { pevAccidentsLine } from "../../../../lib/pev-lines";
import type { PevSignedRelease } from "../../../../lib/pev-release";
import { StepReasonDialog } from "../onboarding-steps/step-reason-dialog";
import { PevActionButton } from "./pev-action-button";
import { PevAttemptList } from "./pev-attempt-list";
import { PevCloseGoodFaithForm } from "./pev-close-good-faith-form";
import { PevEditContactDialog } from "./pev-edit-contact-dialog";
import { PevEmployerHead, PevStatusPill } from "./pev-employer-head";
import { PevIconPill } from "./pev-icon-pill";
import { PevLogTryForm } from "./pev-log-try-form";
import { PevRecordAnswerForm } from "./pev-record-answer-form";
import { PevReleasePill } from "./pev-release-pill";
import { PevResultStrip } from "./pev-result-strip";

/** The form open under the actions — one at a time. */
type Panel = "record" | "close" | "log" | null;

/** The backend's floor for a cancel reason (`PevCloseBody.note`). */
const CANCEL_REASON_MIN = 3;

/**
 * Why a call reminder can't be scheduled — the backend's refusal (one pending
 * call at a time), checked before asking: the line names when it's set for.
 */
const callBlockedBy = (request: PevRequestRead) => {
  if (request.pending_call) {
    const line = pevCallReminderLine(request.pending_call);
    return line
      ? `${line} — log its result first.`
      : "A call is already scheduled for this employer.";
  }
  if (request.attempts?.some((attempt) => attempt.scheduled))
    return "A call is already scheduled for this employer.";
  return null;
};

/** Why the request can't be closed with a good-faith effort — the backend's `check_can_close_no_response`. */
const closeBlockedBy = (request: PevRequestRead) =>
  request.tries_made ? null : "Log at least one try before closing, so the file shows the effort.";

/**
 * Why an answer can't be recorded — the backend's `check_can_answer`, and its
 * 403 for a job under another DOT agency without `drug_alcohol_result:read`.
 */
const answerBlockedBy = (request: PevRequestRead, canReadDrugAlcohol: boolean) => {
  if (request.status !== "sent" && request.status !== "no_response")
    return request.status === "not_sent"
      ? "Send the request before recording their answer."
      : "This request can't take an answer now.";
  if (request.dot_testing_inquiry && !canReadDrugAlcohol)
    return "This job was under another DOT agency: its drug and alcohol answers (49 CFR 40.25) are entered by your drug and alcohol program contact.";
  return null;
};

/**
 * An employer the tries are about (component 5602:83851): the head with the
 * status pill and the request form's preview, the tries so far, then by
 * where it stands —
 *
 * - not sent (no frame): the backend's chip says what it waits on. Without a
 *   signed release naming the employer (49 CFR 40.321(b)) "Send release"
 *   sends the driver one — the request goes out by itself once it's signed;
 *   with one, "Send request" emails the form to the safety contact.
 * - waiting: the frame's three outline actions — schedule a call reminder
 *   (it joins the tries, 5602:84310, and opens a recruiter task at the call
 *   time; while pending its time shows under the tries), record their
 *   answer (its form opens under them, 5602:83852), close with a good-faith
 *   effort (its form, 5602:84059) — then "Log a try" for a follow-up made
 *   outside Rooler (no frame; same form geometry).
 * - answered on this visit: what was entered, in a strip in the actions'
 *   place (5602:84732) — a later visit shows the answered card instead;
 * - closed with a good-faith effort: when and why in the same strip (Q14),
 *   and only "Record their answer" left, for a late answer.
 *
 * A request not sent or waiting can be cancelled (not a DOT employer after
 * all, a duplicate) with a reason. Until an answer is in, the head's pencil
 * edits the contact details (`PevEditContactDialog`) — how an employer added
 * without an email gets one, so its request can go out. Only who can write sees the actions; the
 * preview is a read.
 */
export function PevInProgressCard({
  candidateUuid,
  request,
  firstName,
  canWrite,
  canReadDrugAlcohol,
  release,
  onAnswered,
}: {
  candidateUuid: string;
  request: PevRequestRead;
  /** The driver's first name, for the close form's "Marcus’s investigation history file". */
  firstName: string | null | undefined;
  /** `hiring_case:update` on a case that isn't archived. */
  canWrite: boolean;
  /** `drug_alcohol_result:read` — records the answer of a job under another DOT agency. */
  canReadDrugAlcohol: boolean;
  /** The signed release naming this employer (or the blanket one it went under), when found. */
  release?: PevSignedRelease;
  /** An answer was saved here — the section keeps the request in this card for the visit. */
  onAnswered: () => void;
}) {
  const command = usePevRequestCommand(candidateUuid, request.uuid);
  const [panel, setPanel] = useState<Panel>(null);
  const [cancelling, setCancelling] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [editing, setEditing] = useState(false);
  const toggle = (next: Exclude<Panel, null>) => setPanel((open) => (open === next ? null : next));
  const running = command.isPending ? (command.variables?.command ?? null) : null;
  const driver = firstName?.trim() || "The driver";

  // `mutateAsync`, not per-call callbacks: a command can move the request out
  // of this card (cancelled → the static card), and the toast must still show.
  const run = async (
    cmd: PevRequestCommand,
    success: string,
    failure: string,
    after?: () => void,
  ) => {
    try {
      await command.mutateAsync(cmd);
      showSuccessToast(success);
      after?.();
    } catch (error) {
      showApiErrorToast(error, failure);
    }
  };

  const preview = async () => {
    setPreviewing(true);
    try {
      await previewPevForm(candidateUuid, request.uuid);
    } catch (error) {
      showApiErrorToast(error, "Could not open the request form");
    } finally {
      setPreviewing(false);
    }
  };

  const open = request.status === "not_sent" || request.status === "sent";
  const callLine =
    request.pending_call && !request.answer ? pevCallReminderLine(request.pending_call) : null;
  // Not once the answer is in: the card is then what was entered, not who to reach.
  const canEdit = canWrite && !request.answer;
  const head = (
    <>
      <PevEmployerHead
        request={request}
        aside={
          <>
            <PevStatusPill request={request} />
            {canEdit ? (
              <PevIconPill
                icon={IconEdit02}
                label="Edit contact details"
                onClick={() => setEditing(true)}
              />
            ) : null}
            {open ? (
              <PevIconPill
                icon={IconEye}
                label="Preview the request form"
                onClick={() => void preview()}
                pending={previewing}
              />
            ) : null}
            <PevReleasePill
              candidateUuid={candidateUuid}
              employerName={request.employer_name}
              release={release}
            />
          </>
        }
      />
      <PevAttemptList attempts={request.attempts ?? []} />
      {callLine ? (
        <p className="flex items-center gap-1.5 text-xs/4.5 font-medium text-label-secondary">
          <IconPhone className="size-4 shrink-0" aria-hidden="true" />
          {callLine}
        </p>
      ) : null}
      {canEdit ? (
        <PevEditContactDialog
          candidateUuid={candidateUuid}
          request={request}
          open={editing}
          onOpenChange={setEditing}
        />
      ) : null}
    </>
  );

  if (request.answer) {
    return (
      <section className="@container flex flex-col gap-2 bg-surface p-3">
        {head}
        <PevResultStrip
          cells={[
            { label: "Dates confirmed", value: request.answer.dates_confirmed },
            {
              label: "Accidents in the last 3 years",
              value: pevAccidentsLine(request.answer, driver),
            },
            { label: "Notes", value: request.answer.notes },
          ]}
        />
      </section>
    );
  }

  const recordForm =
    panel === "record" ? (
      <PevRecordAnswerForm
        candidateUuid={candidateUuid}
        request={request}
        onSaved={onAnswered}
        onDone={() => setPanel(null)}
      />
    ) : null;
  const recordButton = (
    <PevActionButton
      onClick={() => toggle("record")}
      blockedBy={answerBlockedBy(request, canReadDrugAlcohol)}
      expanded={panel === "record"}
    >
      Record their answer
    </PevActionButton>
  );
  const cancelButton = (
    <PevActionButton onClick={() => setCancelling(true)} pending={running === "cancel"}>
      {running === "cancel" ? "Cancelling…" : "Cancel request"}
    </PevActionButton>
  );
  const cancelDialog = (
    <StepReasonDialog
      open={cancelling}
      onOpenChange={setCancelling}
      title={`Cancel the request to ${request.employer_name}`}
      description="For an employer that wasn't DOT-regulated after all, or a duplicate. It stays in the investigation file as cancelled."
      placeholder="For example: listed twice on the application."
      minLength={CANCEL_REASON_MIN}
      confirmLabel="Cancel request"
      isPending={running === "cancel"}
      onConfirm={(reason) =>
        void run(
          { command: "cancel", reason },
          `Request to ${request.employer_name} cancelled`,
          "Could not cancel the request",
          () => setCancelling(false),
        )
      }
    />
  );
  const card = (children: ReactNode) => (
    <section className="@container flex flex-col gap-2 bg-surface p-3">
      {head}
      {children}
    </section>
  );

  if (request.status === "no_response") {
    return card(
      <>
        <PevResultStrip
          cells={[
            { label: "Closed", value: request.closed_at ? formatDate(request.closed_at) : null },
            { label: "Why it was closed", value: request.close_reason },
          ]}
        />
        {canWrite ? <div className="flex flex-wrap gap-2">{recordButton}</div> : null}
        {canWrite ? recordForm : null}
      </>,
    );
  }

  if (!canWrite) return card(null);

  if (request.status === "not_sent") {
    const sendAction =
      request.release_status === "named" ? (
        <PevActionButton
          onClick={() =>
            void run(
              { command: "send" },
              `Request sent to ${request.employer_name}`,
              "Could not send the request",
            )
          }
          blockedBy={
            request.contact_email
              ? null
              : "Add the employer's email address first, in Edit contact details."
          }
          pending={running === "send"}
        >
          {running === "send" ? "Sending…" : "Send request"}
        </PevActionButton>
      ) : (
        <PevActionButton
          onClick={() =>
            void run(
              { command: "release" },
              `${driver} was sent a release naming ${request.employer_name}. The request goes out once it's signed.`,
              "Could not send the release",
            )
          }
          pending={running === "release"}
        >
          {running === "release"
            ? "Sending…"
            : request.release_status === "waiting_for_release"
              ? "Send release again"
              : "Send release"}
        </PevActionButton>
      );
    return card(
      <>
        <div className="flex flex-wrap gap-2">
          {sendAction}
          {cancelButton}
        </div>
        {cancelDialog}
      </>,
    );
  }

  if (request.status !== "sent") return card(null);

  return card(
    <>
      <div className="flex flex-wrap gap-2">
        <PevActionButton
          onClick={() =>
            void run(
              { command: "call" },
              `Call reminder set for the next weekday, 10:00 AM ${request.employer_name}'s time — a task was added for the recruiter. Call them then and log the result.`,
              "Could not set the call reminder",
            )
          }
          blockedBy={callBlockedBy(request)}
          pending={running === "call"}
        >
          {/* No call is placed (the voice assistant can't be linked to a PEV
              request yet): this schedules a try for a person to make and log. */}
          <IconPhone aria-hidden="true" />
          {running === "call" ? "Scheduling…" : "Schedule a call reminder"}
        </PevActionButton>
        {recordButton}
        <PevActionButton
          onClick={() => toggle("close")}
          blockedBy={closeBlockedBy(request)}
          expanded={panel === "close"}
        >
          Close with good-faith effort
        </PevActionButton>
        <PevActionButton onClick={() => toggle("log")} expanded={panel === "log"}>
          Log a try
        </PevActionButton>
        {cancelButton}
      </div>
      {recordForm}
      {panel === "close" ? (
        <PevCloseGoodFaithForm
          candidateUuid={candidateUuid}
          request={request}
          firstName={firstName}
          onDone={() => setPanel(null)}
        />
      ) : null}
      {panel === "log" ? (
        <PevLogTryForm
          candidateUuid={candidateUuid}
          request={request}
          onDone={() => setPanel(null)}
        />
      ) : null}
      {cancelDialog}
    </>,
  );
}
