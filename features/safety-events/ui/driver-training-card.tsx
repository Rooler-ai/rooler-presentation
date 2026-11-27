"use client";

import type { TrainingAssignmentRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { DetailSideCard, ScopedLink } from "@/shared/ui";

import { COACHING_ASSIGNMENT_PARAM } from "../hooks/use-coaching-assignment-param";
import { useDriverTraining } from "../hooks/use-training-assignments";
import { isTrainingOpen, scoreLine } from "../model/training";
import { RailCardSkeleton } from "./rail-card-skeleton";

/** How many rows the rail shows before "N more" links to the full queue. */
const SHOWN = 8;

/** The assignment's dialog on Safety › Coaching & training (app-relative; `ScopedLink` adds the org). */
const assignmentHref = (uuid: string) =>
  `/safety/coaching?${COACHING_ASSIGNMENT_PARAM}=${encodeURIComponent(uuid)}`;

/** "To do · Coach call · due Nov 20" while open; "Passed · In the driver app · Nov 12 · 90 · pass 80" once closed. */
function trainingLine(assignment: TrainingAssignmentRead): string {
  if (isTrainingOpen(assignment)) {
    return [
      assignment.status_label,
      assignment.delivery_label,
      `due ${formatDate(assignment.due_on)}`,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return [
    assignment.status_label,
    assignment.delivery_label,
    assignment.completed_at ? formatDate(assignment.completed_at) : null,
    scoreLine(assignment),
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * "Training" — the driver's lessons and coaching in the selected companies,
 * newest first (`GET /safety/drivers/{uuid}/training`, handoff 15): what it
 * was, its status and due date, or when it closed and the score, and whether
 * the driver signed. Each row opens it on Safety › Coaching & training. A
 * driver page rail card beside "Warnings and charges".
 */
export function DriverTrainingCard({ driverUuid }: { driverUuid: string }) {
  const training = useDriverTraining(driverUuid);
  const rows = training.data ?? [];

  let body;
  if (training.isLoading) {
    body = <RailCardSkeleton />;
  } else if (training.isError) {
    body = <p className="text-label-secondary">Training couldn’t be loaded.</p>;
  } else if (rows.length === 0) {
    body = <p className="text-label-secondary">No lessons or coaching yet.</p>;
  } else {
    body = (
      <>
        <ul className="flex flex-col gap-2">
          {rows.slice(0, SHOWN).map((assignment) => (
            <TrainingItem key={assignment.uuid} assignment={assignment} />
          ))}
        </ul>
        {rows.length > SHOWN ? (
          <p className="text-label-secondary">
            {rows.length - SHOWN} more on Safety › Coaching & training.
          </p>
        ) : null}
      </>
    );
  }

  return (
    <DetailSideCard title="Training" contentClassName="gap-2.5 text-sm/5 text-label">
      {body}
    </DetailSideCard>
  );
}

function TrainingItem({ assignment }: { assignment: TrainingAssignmentRead }) {
  const open = isTrainingOpen(assignment);
  const overdue = open && assignment.overdue;
  return (
    <li className="flex flex-col">
      <ScopedLink
        href={assignmentHref(assignment.uuid)}
        className="self-start font-medium text-primary underline [text-underline-position:from-font] hover:opacity-80"
      >
        {assignment.lesson?.title ?? assignment.title}
      </ScopedLink>
      <span className={cn("text-label-secondary", overdue && "text-accent-red")}>
        {trainingLine(assignment)}
        {overdue ? " · Overdue" : null}
      </span>
      {assignment.acknowledged_at ? (
        <span className="text-label-tertiary">
          Signed
          {assignment.acknowledged_name ? ` by ${assignment.acknowledged_name}` : null}{" "}
          {formatDate(assignment.acknowledged_at)}
        </span>
      ) : null}
    </li>
  );
}
