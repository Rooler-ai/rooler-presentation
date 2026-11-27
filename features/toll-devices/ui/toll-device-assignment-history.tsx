"use client";

import type { TollDeviceAssignmentRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";

import {
  useTollDeviceAssignmentsQuery,
  type TollDeviceAssignmentScope,
} from "../hooks/use-toll-device-detail-query";

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
});

const formatDate = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
};

/** The truck the tag sat on — a tag is mounted, so the truck leads the row. */
const carrierLabel = (assignment: TollDeviceAssignmentRead): string =>
  assignment.truck?.truck_number ? `Truck ${assignment.truck.truck_number}` : "—";

/** Read from a truck's end the row names the tag: nickname, else its number. */
const deviceLabel = (assignment: TollDeviceAssignmentRead): string =>
  assignment.device.nickname || assignment.device.device_number;

/**
 * The mount timeline (mirrors the fuel card's assignment history), read from
 * either end. `valid_to: null` is the standing mount — a crossing attributes
 * to whoever carried the tag at the time.
 *
 * Scoped to a device the row names the truck that carried it; scoped to a
 * truck or driver it names the tag, since the carrier is whoever's page it is.
 */
export function TollDeviceAssignmentHistory({ scope }: { scope: TollDeviceAssignmentScope }) {
  const { rows: assignments, isLoading } = useTollDeviceAssignmentsQuery(scope);
  const byDevice = scope.by === "device";

  if (isLoading) {
    return <p className="text-sm text-label-tertiary">Loading history…</p>;
  }
  if (!assignments.length) {
    return (
      <p className="text-sm text-label-tertiary">
        {byDevice
          ? "This transponder has never been mounted."
          : scope.by === "truck"
            ? "This truck has never carried a transponder."
            : "No transponder has been linked to this driver."}
      </p>
    );
  }

  return (
    <ol className="flex flex-col">
      {assignments.map((assignment, index) => {
        const isLast = index === assignments.length - 1;
        return (
          <li key={assignment.uuid} className="flex gap-2">
            <div className="flex w-4 shrink-0 flex-col items-center">
              <span
                aria-hidden
                className="mt-1 size-4 shrink-0 rounded-full border-[3px] border-primary bg-surface"
              />
              {isLast ? null : <span aria-hidden className="-mb-3 w-0.5 flex-1 bg-primary" />}
            </div>
            <div className={cn("min-w-0 flex-1", !isLast && "pb-2")}>
              <div className="flex flex-col gap-1 rounded-xl border border-line bg-surface-secondary p-2">
                <span className="truncate text-base leading-5 font-medium text-label">
                  {byDevice ? carrierLabel(assignment) : deviceLabel(assignment)}
                  {byDevice && assignment.driver?.name ? (
                    <span className="text-label-secondary"> · {assignment.driver.name}</span>
                  ) : null}
                </span>
                <span className="text-sm leading-5 text-label-secondary">
                  {formatDate(assignment.valid_from)} {"->"}{" "}
                  {assignment.valid_to ? formatDate(assignment.valid_to) : "present"}
                </span>
                {assignment.note ? (
                  <span className="text-sm text-label-tertiary">{assignment.note}</span>
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
