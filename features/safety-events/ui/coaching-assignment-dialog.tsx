"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { TrainingAssignmentRead } from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { EditDateField, EditEntityField, FormModal, FormModalFooter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";

import { COACH_EVENTS_LIMIT } from "../hooks/use-driver-coaching";
import { useCompanyTimeZone } from "../hooks/use-safety-events";
import { useUpdateTrainingAssignment } from "../hooks/use-training-assignments";
import {
  isCoachingAssignment,
  isTrainingOpen,
  scoreLine,
  trainingAction,
  type TrainingActionKey,
} from "../model/training";
import { CoachEventsDialog } from "./coach-events-dialog";
import {
  TrainingExcuseForm,
  TrainingResultForm,
  TrainingScheduleForm,
} from "./training-action-forms";

/** An open coaching or lesson (`assigned`, `scheduled`, `in_progress`). */
export const isCoachingOpen = isTrainingOpen;

const schema = z.object({
  owner: z.string().nullable().refine(Boolean, "Choose a coach"),
  dueOn: z.string().min(1, "Choose a due date"),
});
type Values = z.infer<typeof schema>;

type Mode = "view" | "result" | "excuse" | "schedule";

const MODE_TITLE: Record<Exclude<Mode, "view">, string> = {
  result: "Record the result",
  excuse: "Excuse the lesson",
  schedule: "Schedule the lesson",
};

const MODE_SUBMIT: Record<Exclude<Mode, "view">, string> = {
  result: "Record",
  excuse: "Excuse",
  schedule: "Save",
};

const MODE_ACTION: Record<Exclude<Mode, "view">, TrainingActionKey> = {
  result: "record_result",
  excuse: "excuse",
  schedule: "schedule",
};

/**
 * One coaching or lesson from Safety › Coaching & training. A coaching shows
 * its events; a lesson its sources, quiz tries, score and the driver's
 * signature. The buttons are the read's `actions[]`, with the API's labels: it
 * decides by status, delivery and the caller's permissions, and a closed one
 * has none. Each lesson action swaps the body for its form (Cancel comes back
 * here); `coach` swaps this dialog for the Coach events one, and the coach and
 * due-date fields appear only with `edit`.
 */
export function CoachingAssignmentDialog({
  assignment,
  onOpenChange,
}: {
  assignment: TrainingAssignmentRead | null;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const actionFormId = useId();
  const [mode, setMode] = useState<Mode>("view");
  const [actionPending, setActionPending] = useState(false);
  const update = useUpdateTrainingAssignment(assignment?.uuid ?? "");
  const timeZone = useCompanyTimeZone();
  const [coachOpen, setCoachOpen] = useState(false);
  const action = (key: TrainingActionKey) => (assignment ? trainingAction(assignment, key) : null);
  const editable = action("edit") !== null;
  const recordResult = action("record_result");
  const schedule = action("schedule");
  const excuse = action("excuse");
  const coachAction = action("coach");
  const coachDriverUuid = assignment?.driver?.uuid ?? null;
  const coachableEvents = (assignment?.events ?? [])
    .filter((event) => event.review_status === "coachable")
    .slice(0, COACH_EVENTS_LIMIT);
  const coachShown = coachOpen && coachAction !== null && coachDriverUuid !== null;
  const coaching = assignment ? isCoachingAssignment(assignment) : true;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { owner: null, dueOn: "" },
  });

  useEffect(() => {
    if (assignment) {
      form.reset({ owner: assignment.owner?.uuid ?? null, dueOn: assignment.due_on });
    }
  }, [assignment, form]);

  // Another assignment, or none: start on its details. An action the API took away can't stay open.
  const assignmentUuid = assignment?.uuid ?? null;
  const modeOffered =
    mode === "view" ||
    (assignment !== null && trainingAction(assignment, MODE_ACTION[mode]) !== null);
  useEffect(() => {
    setMode("view");
    setActionPending(false);
    setCoachOpen(false);
  }, [assignmentUuid]);
  useEffect(() => {
    if (!modeOffered) setMode("view");
  }, [modeOffered]);

  const backToView = useCallback(() => setMode("view"), []);

  const submit = form.handleSubmit((values) => {
    if (!assignment) return;
    const body: { owner_uuid?: string; due_on?: string } = {};
    if (values.owner && values.owner !== (assignment.owner?.uuid ?? null)) {
      body.owner_uuid = values.owner;
    }
    if (values.dueOn !== assignment.due_on) body.due_on = values.dueOn;
    if (Object.keys(body).length === 0) {
      onOpenChange(false);
      return;
    }
    update.mutate(body, { onSuccess: () => onOpenChange(false) });
  });

  const busy = update.isPending || actionPending;

  let footer;
  if (mode !== "view") {
    footer = (
      <FormModalFooter
        formId={actionFormId}
        onCancel={backToView}
        submitLabel={MODE_SUBMIT[mode]}
        isPending={actionPending}
      />
    );
  } else if (editable) {
    footer = (
      <FormModalFooter
        formId={formId}
        onCancel={() => onOpenChange(false)}
        isPending={update.isPending}
      />
    );
  }

  return (
    <>
      <FormModal
        open={assignment !== null && !coachShown}
        onOpenChange={(next) => {
          if (!busy) onOpenChange(next);
        }}
        title={mode === "view" ? (coaching ? "Coaching" : "Lesson") : MODE_TITLE[mode]}
        size="sm"
        footer={footer}
      >
        {assignment && mode === "result" ? (
          <TrainingResultForm
            formId={actionFormId}
            assignment={assignment}
            onDone={backToView}
            onPendingChange={setActionPending}
          />
        ) : null}
        {assignment && mode === "excuse" ? (
          <TrainingExcuseForm
            formId={actionFormId}
            assignment={assignment}
            onDone={backToView}
            onPendingChange={setActionPending}
          />
        ) : null}
        {assignment && mode === "schedule" ? (
          <TrainingScheduleForm
            formId={actionFormId}
            assignment={assignment}
            onDone={backToView}
            onPendingChange={setActionPending}
          />
        ) : null}
        {assignment && mode === "view" ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-label">{assignment.title}</p>
              <p className="text-[13px] text-label-secondary">
                {assignment.status_label}
                {assignment.overdue && isTrainingOpen(assignment) ? (
                  <span className="font-medium text-destructive"> · Overdue</span>
                ) : null}
                {assignment.excuse_reason
                  ? ` · ${assignment.excuse_label ?? assignment.excuse_reason}`
                  : null}
                {assignment.completed_at ? ` · ${formatDate(assignment.completed_at)}` : null}
                {assignment.completed_by?.full_name
                  ? ` by ${assignment.completed_by.full_name}`
                  : null}
              </p>
            </div>

            {recordResult || schedule || excuse || coachAction ? (
              <div className="flex flex-wrap gap-2">
                {coachAction ? (
                  <Button
                    size="sm"
                    onClick={() => setCoachOpen(true)}
                    disabled={busy || coachableEvents.length === 0 || coachDriverUuid === null}
                  >
                    {coachAction.label}
                  </Button>
                ) : null}
                {recordResult ? (
                  <Button size="sm" onClick={() => setMode("result")} disabled={busy}>
                    {recordResult.label}
                  </Button>
                ) : null}
                {schedule ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setMode("schedule")}
                    disabled={busy}
                  >
                    {schedule.label}
                  </Button>
                ) : null}
                {excuse ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setMode("excuse")}
                    disabled={busy}
                  >
                    {excuse.label}
                  </Button>
                ) : null}
              </div>
            ) : null}

            {editable ? (
              <Form {...form}>
                <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
                  <EditEntityField
                    control={form.control}
                    name="owner"
                    label="Coach"
                    entityType="user"
                    required
                  />
                  <EditDateField control={form.control} name="dueOn" label="Due" required />
                </form>
              </Form>
            ) : (
              <dl className="grid grid-cols-[96px_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="text-label-secondary">Coach</dt>
                <dd className="text-label">{assignment.owner?.full_name ?? "—"}</dd>
                <dt className="text-label-secondary">Due</dt>
                <dd className="text-label">{formatDate(assignment.due_on)}</dd>
              </dl>
            )}

            <TrainingFacts assignment={assignment} />

            {assignment.events && assignment.events.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <p className="text-[13px] font-medium text-label-secondary">
                  Events ({assignment.events.length})
                </p>
                <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
                  {assignment.events.map((event) => (
                    <li
                      key={event.uuid}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                    >
                      <span className="truncate text-label">{event.label}</span>
                      <span className="shrink-0 text-[13px] text-label-secondary">
                        {formatDate(event.occurred_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </FormModal>
      {coachAction && coachDriverUuid ? (
        <CoachEventsDialog
          driverUuid={coachDriverUuid}
          events={coachableEvents}
          timeZone={timeZone}
          open={coachShown}
          onOpenChange={setCoachOpen}
        />
      ) : null}
    </>
  );
}

/**
 * The rest of what the read carries — the lesson, why it was assigned, how
 * and when, the score, the driver's signature, the notes, then the sources
 * and the quiz tries. Rows with nothing to show are left out.
 */
function TrainingFacts({ assignment }: { assignment: TrainingAssignmentRead }) {
  const facts: Array<[string, string]> = [];
  if (assignment.lesson) facts.push(["Lesson", assignment.lesson.title]);
  if (assignment.trigger_label) facts.push(["Why", assignment.trigger_label]);
  if (assignment.delivery_label) facts.push(["How", assignment.delivery_label]);
  if (assignment.scheduled_at) facts.push(["Booked for", formatDateTime(assignment.scheduled_at)]);
  const score = scoreLine(assignment);
  if (score) facts.push(["Score", score]);
  if ((assignment.attempt ?? 1) > 1) facts.push(["Try", String(assignment.attempt)]);
  if (assignment.language) facts.push(["Language", assignment.language.toUpperCase()]);
  if (assignment.acknowledged_at) {
    facts.push([
      "Signed",
      [assignment.acknowledged_name, formatDateTime(assignment.acknowledged_at)]
        .filter(Boolean)
        .join(" · "),
    ]);
  }
  if (assignment.excuse_note) facts.push(["Excuse note", assignment.excuse_note]);
  if (assignment.note) facts.push(["Note", assignment.note]);

  const sources = assignment.sources ?? [];
  const attempts = assignment.attempts ?? [];
  if (facts.length === 0 && sources.length === 0 && attempts.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      {facts.length > 0 ? (
        <dl className="grid grid-cols-[96px_1fr] gap-x-3 gap-y-2 text-sm">
          {facts.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-label-secondary">{label}</dt>
              <dd className="whitespace-pre-line break-words text-label">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {sources.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] font-medium text-label-secondary">Reasons ({sources.length})</p>
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {sources.map((source, index) => (
              <li key={source.uuid ?? `${source.type}-${index}`} className="px-3 py-2 text-sm">
                {source.label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {attempts.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] font-medium text-label-secondary">Quiz tries</p>
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {attempts.map((attempt) => (
              <li
                key={attempt.attempt}
                className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
              >
                <span className="text-label">
                  Try {attempt.attempt}
                  {attempt.score !== null && attempt.score !== undefined
                    ? ` · ${attempt.score}`
                    : null}
                  {" · "}
                  <span className={attempt.passed ? "text-accent-green" : "text-accent-red"}>
                    {attempt.passed ? "Passed" : "Not passed"}
                  </span>
                  {attempt.language ? ` · ${attempt.language.toUpperCase()}` : null}
                </span>
                <span className="shrink-0 text-[13px] text-label-secondary">
                  {formatDateTime(attempt.submitted_at)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
