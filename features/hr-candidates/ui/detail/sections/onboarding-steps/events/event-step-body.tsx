"use client";

import { useState, type ComponentType } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import type { EventCommandResult, EventRead } from "@/shared/api/generated/models";
import { buildFromParam } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  OutlineStatusBadge,
  showApiErrorToast,
  showInfoToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import {
  IconCalendar,
  IconCheckCircle,
  IconEdit02,
  IconEye,
  IconFile05,
  IconSlashCircle01,
} from "@/shared/ui/icons";

import {
  useCandidateEventMutations,
  useCandidateEventsQuery,
} from "../../../../../hooks/use-candidate-events";
import {
  CLOSED_STEP_STATUSES,
  EVENT_STATE_CLASS,
  eventActions,
  eventSubLine,
  formatEventTime,
  type EventStepKey,
} from "../../../../../lib/event-step";
import { StepBodyBlock, StepBodyDivider } from "../step-body-parts";
import { StepReasonDialog } from "../step-reason-dialog";
import { AcceptCdlDialog } from "./accept-cdl-dialog";
import { RecordResultDialog } from "./record-result-dialog";
import { ScheduleEventDialog } from "./schedule-event-dialog";
import { StepActionButton } from "./step-action-button";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
type Dialog = "schedule" | "reschedule" | "result" | "cancel" | "change" | "accept-cdl";
/** Opens the Record orientation page instead of a dialog. */
type PageAction = "orientation-record" | "orientation-edit" | "orientation-view";

/** Event states that carry a recorded result — the orientation form edits it as a new version. */
const RESULT_STATES = new Set(["attended", "partial", "no_show"]);

const LABEL: Record<EventStepKey, string> = { orientation: "Orientation", road_test: "Road test" };

/**
 * "Oct 28, 2026, 01:00 PM GMT+5 · 60 min · Dallas terminal · Rachel Kim" — the
 * viewer's timezone, plus the company's local time when its clock differs.
 */
const detailsLine = (event: EventRead) =>
  [
    formatEventTime(event.scheduled_at, event.timezone),
    `${event.duration_minutes} min`,
    event.location,
    (event.staff ?? []).map((s) => s.full_name).join(", ") || null,
  ]
    .filter(Boolean)
    .join(" · ");

/**
 * The live event: the backend's state pill, its sub line when it says more
 * than the date (the time is shown once, in the details line), when / where /
 * who, the result lines.
 */
const EventSummary = ({ event }: { event: EventRead }) => {
  const subLine = eventSubLine(event);
  return (
    <StepBodyBlock>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm/5 font-semibold text-label">{event.title}</p>
        <OutlineStatusBadge
          label={event.state_label}
          className={EVENT_STATE_CLASS[event.state] ?? "text-label-tertiary"}
        />
      </div>
      {subLine ? <p className="text-sm/5 font-medium text-label-tertiary">{subLine}</p> : null}
      <p className="text-sm/5 font-medium text-label-tertiary">{detailsLine(event)}</p>
      {event.note ? (
        <p className="text-sm/5 font-medium text-label-secondary">{event.note}</p>
      ) : null}
      {event.certificate_line ? (
        <p className="text-sm/5 font-medium text-label-tertiary">{event.certificate_line}</p>
      ) : null}
    </StepBodyBlock>
  );
};

/**
 * Expanded orientation / road test row (docs/guides/hr/02b): the live event
 * and the commands its state allows — Schedule, Record result, Reschedule,
 * Cancel, Change (clear the result) and, for the road test, Accept CDL instead
 * (49 CFR 391.33). No Figma frame draws this body; it borrows the drug-test
 * row's language (a note over a button row, Figma 5450:88386). For the
 * orientation, "Record result" opens the full Record orientation page
 * (topics, sign-off, follow-ups — docs/guides/hr/08); a result saved there
 * is edited there ("Edit result", a new version) or, on a read-only case,
 * shown ("View result"). The road test keeps the inline dialog.
 */
export const EventStepBody = ({
  candidateUuid,
  stepKey,
  stepStatus,
  readOnly,
}: {
  candidateUuid: string;
  stepKey: EventStepKey;
  /** `StepRead.status` — a step closed by hand takes no event command. */
  stepStatus: string;
  readOnly: boolean;
}) => {
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);
  const canUpdate = useCan(PERMISSIONS.HIRING_CASE_UPDATE);
  const query = useCandidateEventsQuery(candidateUuid);
  const mutations = useCandidateEventMutations(candidateUuid);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (!canRead) return null;
  if (query.isPending || query.isError) {
    return (
      <StepBodyBlock>
        <p className="text-sm/5 font-medium text-label-tertiary">
          {query.isPending ? "Loading…" : `The ${LABEL[stepKey].toLowerCase()} couldn't be loaded.`}
        </p>
      </StepBodyBlock>
    );
  }

  const event = query.data.live[stepKey] ?? null;
  const allowed = eventActions(stepKey, event, stepStatus);
  const busy = Object.values(mutations).some((m) => m.isPending);
  const close = () => setDialog(null);

  /** Close the dialog; the backend's messages ("Road test certificate added…") become toasts. */
  const done = (fallback: string) => (result: EventCommandResult) => {
    close();
    const messages = result.messages ?? [];
    if (messages.length > 0) showInfoToast(fallback, messages.join(" "));
    else showSuccessToast(fallback);
  };
  const failed = (fallback: string) => (error: unknown) => showApiErrorToast(error, fallback);

  /** The orientation page, its back arrow returning here (this page's own `from` kept). */
  const orientationHref = (eventUuid: string) => {
    const from = buildFromParam(pathname, searchParams, { keepOriginFrom: true });
    const base = `/hr/candidates/${candidateUuid}/orientation/${eventUuid}`;
    return from ? `${base}?from=${encodeURIComponent(from)}` : base;
  };
  const isOrientation = stepKey === "orientation";
  const hasSavedForm =
    isOrientation &&
    event !== null &&
    event.has_orientation_result === true &&
    RESULT_STATES.has(event.state);

  const actions: {
    key: Dialog | PageAction;
    label: string;
    icon?: Icon;
    className?: string;
  }[] = [];
  if (!readOnly && canUpdate) {
    if (allowed.schedule) {
      actions.push({
        key: "schedule",
        label: `Schedule ${LABEL[stepKey].toLowerCase()}`,
        icon: IconCalendar,
      });
    }
    if (event && allowed.recordResult) {
      actions.push({
        key: isOrientation ? "orientation-record" : "result",
        label: "Record result",
        icon: IconCheckCircle,
      });
    }
    if (hasSavedForm) {
      actions.push({ key: "orientation-edit", label: "Edit result", icon: IconEdit02 });
    }
    if (event && allowed.reschedule) {
      actions.push({ key: "reschedule", label: "Reschedule", icon: IconCalendar });
    }
    if (event && allowed.change) {
      actions.push({ key: "change", label: "Change", icon: IconEdit02 });
    }
    if (allowed.acceptCdl) {
      actions.push({ key: "accept-cdl", label: "Accept CDL instead", icon: IconFile05 });
    }
    if (event && allowed.cancel) {
      actions.push({
        key: "cancel",
        label: "Cancel",
        icon: IconSlashCircle01,
        className: "text-accent-red",
      });
    }
  } else if (hasSavedForm) {
    actions.push({ key: "orientation-view", label: "View result", icon: IconEye });
  }

  const runAction = (key: Dialog | PageAction) => {
    if (key === "orientation-record" || key === "orientation-edit" || key === "orientation-view") {
      if (event) router.push(orientationHref(event.uuid));
      return;
    }
    setDialog(key);
  };

  return (
    <>
      {event && event.state !== "cancelled" && event.state !== "rescheduled" ? (
        <EventSummary event={event} />
      ) : (
        <StepBodyBlock>
          <p className="text-sm/5 font-medium text-label-tertiary">
            {CLOSED_STEP_STATUSES.has(stepStatus)
              ? `No ${LABEL[stepKey].toLowerCase()} on record — the step was closed without one.`
              : event?.state === "cancelled"
                ? `The ${LABEL[stepKey].toLowerCase()} was cancelled. Schedule a new one to go on.`
                : `No ${LABEL[stepKey].toLowerCase()} scheduled yet.`}
          </p>
        </StepBodyBlock>
      )}
      {actions.length > 0 ? (
        <>
          <StepBodyDivider />
          <StepBodyBlock>
            <div className="flex flex-wrap items-start gap-2">
              {actions.map((action, index) => {
                const ActionIcon = action.icon;
                return (
                  <StepActionButton
                    key={action.key}
                    variant={index === 0 && action.key !== "cancel" ? "default" : "outline"}
                    className={action.className}
                    disabled={busy}
                    onClick={() => runAction(action.key)}
                  >
                    {ActionIcon ? <ActionIcon aria-hidden="true" /> : null}
                    {action.label}
                  </StepActionButton>
                );
              })}
            </div>
          </StepBodyBlock>
        </>
      ) : null}

      <ScheduleEventDialog
        open={dialog === "schedule"}
        onOpenChange={(open) => setDialog(open ? "schedule" : null)}
        title={`Schedule ${LABEL[stepKey].toLowerCase()}`}
        confirmLabel="Schedule"
        withStaff
        isPending={mutations.schedule.isPending}
        onConfirm={(values) =>
          mutations.schedule.mutate(
            {
              step_key: stepKey,
              scheduled_at: values.scheduledAt,
              duration_minutes: values.durationMinutes,
              location: values.location,
              staff_user_uuids: values.staffUserUuids,
              notify_driver: values.notifyDriver,
            },
            {
              onSuccess: done(`${LABEL[stepKey]} scheduled.`),
              onError: failed(`Couldn't schedule the ${LABEL[stepKey].toLowerCase()}.`),
            },
          )
        }
      />

      {event ? (
        <>
          <ScheduleEventDialog
            open={dialog === "reschedule"}
            onOpenChange={(open) => setDialog(open ? "reschedule" : null)}
            title={`Reschedule ${LABEL[stepKey].toLowerCase()}`}
            confirmLabel="Reschedule"
            withStaff={false}
            initialLocation={event.location}
            initialDuration={event.duration_minutes}
            isPending={mutations.reschedule.isPending}
            onConfirm={(values) =>
              mutations.reschedule.mutate(
                {
                  eventUuid: event.uuid,
                  body: {
                    scheduled_at: values.scheduledAt,
                    duration_minutes: values.durationMinutes,
                    location: values.location,
                    notify_driver: values.notifyDriver,
                  },
                },
                {
                  onSuccess: done(`${LABEL[stepKey]} rescheduled.`),
                  onError: failed(`Couldn't reschedule the ${LABEL[stepKey].toLowerCase()}.`),
                },
              )
            }
          />
          <RecordResultDialog
            open={dialog === "result"}
            onOpenChange={(open) => setDialog(open ? "result" : null)}
            stepKey={stepKey}
            isPending={mutations.recordResult.isPending}
            onConfirm={(body) =>
              mutations.recordResult.mutate(
                { eventUuid: event.uuid, body },
                {
                  onSuccess: done("Result recorded."),
                  onError: failed("Couldn't record the result."),
                },
              )
            }
          />
          <StepReasonDialog
            open={dialog === "cancel"}
            onOpenChange={(open) => setDialog(open ? "cancel" : null)}
            title={`Cancel ${LABEL[stepKey].toLowerCase()}`}
            description="The step goes back to not started."
            label="Reason (optional)"
            confirmLabel="Cancel event"
            isPending={mutations.cancel.isPending}
            onConfirm={(reason) =>
              mutations.cancel.mutate(
                { eventUuid: event.uuid, reason: reason || undefined },
                {
                  onSuccess: done(`${LABEL[stepKey]} cancelled.`),
                  onError: failed(`Couldn't cancel the ${LABEL[stepKey].toLowerCase()}.`),
                },
              )
            }
          />
          <StepReasonDialog
            open={dialog === "change"}
            onOpenChange={(open) => setDialog(open ? "change" : null)}
            title="Clear the result"
            description="The result is cleared and the step reopens, so a new one can be recorded."
            label="Reason (optional)"
            confirmLabel="Clear result"
            isPending={mutations.clearResult.isPending}
            onConfirm={(reason) =>
              mutations.clearResult.mutate(
                { eventUuid: event.uuid, reason: reason || undefined },
                {
                  onSuccess: done("Result cleared."),
                  onError: failed("Couldn't clear the result."),
                },
              )
            }
          />
        </>
      ) : null}

      {stepKey === "road_test" ? (
        <AcceptCdlDialog
          open={dialog === "accept-cdl"}
          onOpenChange={(open) => setDialog(open ? "accept-cdl" : null)}
          isPending={mutations.acceptCdl.isPending}
          onConfirm={(body) =>
            mutations.acceptCdl.mutate(body, {
              onSuccess: done("CDL accepted in place of the road test."),
              onError: failed("Couldn't accept the CDL."),
            })
          }
        />
      ) : null}
    </>
  );
};
