"use client";

import type {
  DisciplineStepRead,
  DriverDisciplineBehavior,
  DriverNoticeRead,
  LadderStepOutput,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { titleCase } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DetailSideCard, ScopedLink } from "@/shared/ui";

import { useDriverDiscipline, useDriverNotices } from "../hooks/use-driver-discipline";
import { formatEventDay } from "../lib/event-format";
import { RailCardSkeleton } from "./rail-card-skeleton";

const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** "25.00" → "$25"; null / unreadable → null. */
const formatAmount = (amount: string | null | undefined): string | null => {
  if (amount === null || amount === undefined || amount === "") return null;
  const value = Number(amount);
  return Number.isFinite(value) ? moneyFormatter.format(value) : null;
};

/**
 * A released charge step's pay decision status (handoff 11: the step carries
 * only `pay_decision_status`, no label) — the queue's own words.
 */
const PAY_DECISION_STATUS_LABEL: Record<string, string> = {
  proposed: "To decide",
  needs_review: "Needs review",
  held: "On hold",
  approved: "Approved",
  waived: "Waived",
  reversed: "Reversed",
  superseded: "Replaced",
};

const payDecisionStatusLabel = (status: string): string =>
  PAY_DECISION_STATUS_LABEL[status] ?? titleCase(status);

/** The decision's dialog on Safety › Pay decisions (app-relative; `ScopedLink` adds the org). */
const payDecisionHref = (uuid: string) =>
  `/safety/pay-decisions?decision=${encodeURIComponent(uuid)}`;

/** "Charge $25 · To decide" once the step's pay decision exists (handoff 11, S1.5). */
const stepLabel = (
  action: string,
  amount: string | null | undefined,
  payDecisionStatus?: string | null,
): string => {
  if (action === "warning") return "Warning";
  if (action === "charge") {
    const money = formatAmount(amount);
    const charge = money ? `Charge ${money}` : "Charge";
    return payDecisionStatus ? `${charge} · ${payDecisionStatusLabel(payDecisionStatus)}` : charge;
  }
  if (action === "review") return "Review by safety";
  return action;
};

const nextStepLabel = (step: LadderStepOutput): string => {
  if (step.action === "warning") return "Next: a written warning";
  if (step.action === "charge") {
    const money = formatAmount(step.amount);
    return money ? `Next: a ${money} charge` : "Next: a charge";
  }
  if (step.action === "review") return "Next: a review by safety";
  return `Next: ${step.action}`;
};

const VOIDED_REASON: Record<string, string> = {
  dismissed: "Event dismissed",
  driver_changed: "Given to another driver",
};

/** On a warning step: "Sent Oct 2, read Oct 3, acknowledged Oct 4" — or "Letter withdrawn". */
const noticeLine = (notice: DriverNoticeRead, timeZone: string | null): string => {
  if (notice.withdrawn_at) return "Letter withdrawn";
  const parts = [`Sent ${formatEventDay(notice.sent_at, timeZone)}`];
  if (notice.read_at) parts.push(`read ${formatEventDay(notice.read_at, timeZone)}`);
  if (notice.acknowledged_at) {
    parts.push(`acknowledged ${formatEventDay(notice.acknowledged_at, timeZone)}`);
  }
  return parts.join(", ");
};

type NoticeTone = "muted" | "done" | "waiting";

const NOTICE_TONE: Record<NoticeTone, string> = {
  muted: "text-label-tertiary",
  done: "text-accent-green",
  waiting: "text-accent-orange",
};

/** A letter's state for the driver: Withdrawn / Acknowledged / Read / Waiting. */
const noticeState = (
  notice: DriverNoticeRead,
  timeZone: string | null,
): { label: string; tone: NoticeTone } => {
  if (notice.withdrawn_at) return { label: "Withdrawn", tone: "muted" };
  if (notice.acknowledged_at) {
    return {
      label: `Acknowledged ${formatEventDay(notice.acknowledged_at, timeZone)}`,
      tone: "done",
    };
  }
  if (notice.read_at) {
    return {
      label: `Read ${formatEventDay(notice.read_at, timeZone)}`,
      tone: notice.needs_acknowledgment ? "waiting" : "done",
    };
  }
  return { label: "Waiting", tone: "waiting" };
};

/**
 * "Warnings and charges" (handoff 10, Warnings, then charges): each behavior's
 * ladder for the driver — the counted steps oldest first, the voided ones
 * muted with why, what the next counted event brings — then the letters. A
 * driver page rail card (`DetailSideCard`).
 */
export function DriverDisciplineCard({
  driverUuid,
  timeZone,
}: {
  driverUuid: string;
  timeZone: string | null;
}) {
  const discipline = useDriverDiscipline(driverUuid);
  const notices = useDriverNotices(driverUuid);

  const behaviors = discipline.data ?? [];
  const letters = notices.data ?? [];
  // A switched-off ladder still shows while it has history for this driver.
  const shown = behaviors.filter(
    (item) => item.active || (item.steps?.length ?? 0) > 0 || (item.voided?.length ?? 0) > 0,
  );
  const isLoading = discipline.isLoading || notices.isLoading;
  const isEmpty = !behaviors.some((item) => item.active) && letters.length === 0;

  let body;
  if (isLoading) {
    body = <RailCardSkeleton />;
  } else if (discipline.isError && notices.isError) {
    body = <p className="text-label-secondary">Warnings and charges couldn’t be loaded.</p>;
  } else if (isEmpty && !discipline.isError && !notices.isError) {
    body = (
      <p className="text-label-secondary">
        No warnings or charges. Events count once a ladder is switched on in the safety settings.
      </p>
    );
  } else {
    body = (
      <>
        {discipline.isError ? (
          <p className="text-label-secondary">The ladders couldn’t be loaded.</p>
        ) : (
          shown.map((item) => (
            <BehaviorLadder key={item.behavior_key} behavior={item} timeZone={timeZone} />
          ))
        )}
        {notices.isError ? (
          <p className="text-label-secondary">The letters couldn’t be loaded.</p>
        ) : letters.length > 0 ? (
          <Letters letters={letters} timeZone={timeZone} />
        ) : null}
      </>
    );
  }

  return (
    <DetailSideCard title="Warnings and charges" contentClassName="gap-2.5 text-sm/5 text-label">
      {body}
    </DetailSideCard>
  );
}

function BehaviorLadder({
  behavior,
  timeZone,
}: {
  behavior: DriverDisciplineBehavior;
  timeZone: string | null;
}) {
  const steps = behavior.steps ?? [];
  const voided = behavior.voided ?? [];
  return (
    <div className="flex flex-col gap-1.5 border-t border-line pt-2.5 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{behavior.label}</span>
        {behavior.active ? null : <span className="text-label-tertiary">Not counting</span>}
      </div>
      <p className="text-label-secondary">
        {behavior.count} in the last {behavior.window_days} days
      </p>
      {steps.length > 0 || voided.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {steps.map((step) => (
            <StepItem key={step.uuid} step={step} timeZone={timeZone} />
          ))}
          {voided.map((step) => (
            <StepItem key={step.uuid} step={step} timeZone={timeZone} voided />
          ))}
        </ul>
      ) : null}
      {behavior.active ? (
        <p className="text-label-secondary">{nextStepLabel(behavior.next_step)}</p>
      ) : null}
    </div>
  );
}

function StepItem({
  step,
  timeZone,
  voided = false,
}: {
  step: DisciplineStepRead;
  timeZone: string | null;
  voided?: boolean;
}) {
  const canReadPayDecisions = useCan(PERMISSIONS.PAY_DECISION_READ);
  const label = stepLabel(step.action, step.amount, step.pay_decision_status);
  const what = [step.event_label, formatEventDay(step.occurred_at, timeZone)]
    .filter(Boolean)
    .join(" · ");
  const status = voided
    ? step.voided_reason
      ? (VOIDED_REASON[step.voided_reason] ?? step.voided_reason)
      : "Not counted"
    : step.waiting_for_review
      ? "Waiting for review"
      : step.notice
        ? noticeLine(step.notice, timeZone)
        : null;
  return (
    <li className={cn("flex flex-col", voided && "text-label-tertiary")}>
      {step.pay_decision_uuid && canReadPayDecisions ? (
        // A voided step's decision is replaced or awaits a reversal — still worth opening.
        <ScopedLink
          href={payDecisionHref(step.pay_decision_uuid)}
          className={cn(
            "self-start underline [text-underline-position:from-font] hover:opacity-80",
            voided ? "text-label-tertiary" : "font-medium text-primary",
          )}
        >
          {label}
        </ScopedLink>
      ) : (
        <span className={voided ? undefined : "font-medium"}>{label}</span>
      )}
      <span className={voided ? undefined : "text-label-secondary"}>
        {[what, status].filter(Boolean).join(" · ")}
      </span>
      {step.waiting_for_review && !voided ? (
        <span className="text-accent-orange">
          Nothing goes to the driver until the event is reviewed.
        </span>
      ) : null}
    </li>
  );
}

function Letters({ letters, timeZone }: { letters: DriverNoticeRead[]; timeZone: string | null }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-line pt-2.5">
      <span className="font-medium">Letters</span>
      <ul className="flex flex-col gap-1.5">
        {letters.map((letter) => {
          const state = noticeState(letter, timeZone);
          return (
            <li key={letter.uuid} className="flex items-start justify-between gap-3">
              <span className="flex min-w-0 flex-col">
                <span className={cn("truncate", letter.withdrawn_at && "text-label-tertiary")}>
                  {letter.title}
                </span>
                <span className="text-label-secondary">
                  Sent {formatEventDay(letter.sent_at, timeZone)}
                </span>
              </span>
              <span className={cn("shrink-0", NOTICE_TONE[state.tone])}>{state.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
