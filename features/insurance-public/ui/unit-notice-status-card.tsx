import type { ReactNode } from "react";

import type { PublicUnitNotice } from "@/shared/api/generated/models";
import {
  IconCheckCircle,
  IconClock,
  IconInfoCircle,
  IconSlashCircle01,
  IconXCircle,
} from "@/shared/ui/icons";
import { PublicCard } from "@/shared/ui/public-page";

import { decisionOf, outcomeLine, outcomeTitle, unitLabel } from "../lib/unit-notice";

/** A centred state card: icon, title, words, an optional action. */
export function UnitNoticeStateCard({
  icon,
  title,
  children,
  action,
  headingLevel = "h2",
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
  headingLevel?: "h1" | "h2";
}) {
  const Heading = headingLevel;
  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card">
        {icon}
      </span>
      <div className="flex max-w-lg flex-col gap-1">
        <Heading className="text-xl leading-6.5 font-semibold text-label">{title}</Heading>
        {children}
      </div>
      {action}
    </PublicCard>
  );
}

/** Too many requests (429): the link is rate limited per IP and per token. */
export function UnitNoticeRateLimitedCard({ action }: { action: ReactNode }) {
  return (
    <UnitNoticeStateCard
      headingLevel="h1"
      icon={<IconClock className="size-6 text-accent-orange" aria-hidden="true" />}
      title="Too many requests right now"
      action={action}
    >
      <p className="text-sm font-medium text-label-tertiary">Wait a minute and try again.</p>
    </UnitNoticeStateCard>
  );
}

/**
 * A recorded answer. `mine` = answered on this page just now; a later visit
 * (or a colleague opening a forwarded link) reads neutrally. The notice keeps
 * no note, so the note shows only right after answering.
 */
export function UnitNoticeOutcomeCard({
  notice,
  mine,
  note,
}: {
  notice: PublicUnitNotice;
  mine: boolean;
  note: string | null;
}) {
  const decision = decisionOf(notice.decision);
  if (!decision) return null;
  const line = outcomeLine(notice, decision);
  const declined = decision === "declined";
  const carrier = notice.carrier.name;

  return (
    <UnitNoticeStateCard
      icon={
        declined ? (
          <IconXCircle className="size-6 text-accent-red" aria-hidden="true" />
        ) : (
          <IconCheckCircle className="size-6 text-accent-green" aria-hidden="true" />
        )
      }
      title={outcomeTitle(decision, unitLabel(notice.unit), mine)}
    >
      <div role="status" className="flex flex-col gap-1">
        {line ? <p className="text-sm font-medium text-label-secondary">{line}.</p> : null}
        <p className="text-sm font-medium text-label-tertiary">
          {mine ? `${carrier} has your answer.` : "The answer is recorded."} To change it, contact{" "}
          {carrier}.
        </p>
      </div>
      {mine && note ? (
        <p className="mt-2 rounded-2xl border border-line bg-surface-card p-3 text-left text-sm font-medium break-words text-label-secondary">
          Your note: {note}
        </p>
      ) : null}
    </UnitNoticeStateCard>
  );
}

/** No answer is possible: cancelled by the carrier, confirmed from the schedule, or not open. */
export function UnitNoticeClosedCard({
  notice,
  view,
}: {
  notice: PublicUnitNotice;
  view: "cancelled" | "confirmed" | "closed";
}) {
  const carrier = notice.carrier.name;
  if (view === "confirmed") {
    return (
      <UnitNoticeStateCard
        icon={<IconCheckCircle className="size-6 text-accent-green" aria-hidden="true" />}
        title="Already confirmed"
      >
        <p className="text-sm font-medium text-label-tertiary">
          This change is already confirmed on the policy. Nothing more is needed from you.
        </p>
      </UnitNoticeStateCard>
    );
  }
  if (view === "cancelled") {
    return (
      <UnitNoticeStateCard
        icon={<IconSlashCircle01 className="size-6 text-accent-orange" aria-hidden="true" />}
        title="This notice was withdrawn"
      >
        <p className="text-sm font-medium text-label-tertiary">
          {carrier} cancelled this request, so no answer is needed. Contact {carrier} with any
          questions.
        </p>
      </UnitNoticeStateCard>
    );
  }
  return (
    <UnitNoticeStateCard
      icon={<IconInfoCircle className="size-6 text-label-tertiary" aria-hidden="true" />}
      title="Not open for an answer"
    >
      <p className="text-sm font-medium text-label-tertiary">
        {`This notice can't be answered here right now. Contact ${carrier} with any questions.`}
      </p>
    </UnitNoticeStateCard>
  );
}
