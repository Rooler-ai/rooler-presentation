"use client";

import type { CompanyEventRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { HoverPrefetchLink, OutlineStatusBadge } from "@/shared/ui";
import { IconMarkerPin01, IconUser02 } from "@/shared/ui/icons";

import {
  candidateHref,
  formatDayHeading,
  formatDuration,
  formatEventTime,
  scheduleStepLabel,
  staffNames,
  type ScheduleDay,
} from "../lib/schedule";
import { SCHEDULE_STATE_CLASS } from "../model/schedule";

const STEP_CHIP_CLASS: Record<string, string> = {
  orientation: "bg-accent-violet/10 text-accent-violet",
  road_test: "bg-accent-blue/10 text-accent-blue",
};

function ScheduleEventRow({ event, scopeKey }: { event: CompanyEventRead; scopeKey: string }) {
  const duration = formatDuration(event.duration_minutes);
  const staff = staffNames(event.staff);
  return (
    <li className="grid grid-cols-1 gap-x-4 gap-y-1.5 px-4 py-3 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:items-center">
      <div className="flex flex-col">
        <span className="text-sm font-medium text-label">
          {formatEventTime(event.scheduled_at, event.timezone)}
        </span>
        {duration ? <span className="text-xs text-label-tertiary">{duration}</span> : null}
      </div>

      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex h-6 shrink-0 items-center rounded-lg px-2 text-xs font-medium",
              STEP_CHIP_CLASS[event.step_key] ?? "bg-surface-secondary text-label-secondary",
            )}
          >
            {scheduleStepLabel(event.step_key)}
          </span>
          <HoverPrefetchLink
            href={candidateHref(scopeKey, event.case_uuid)}
            className="truncate text-sm font-medium text-label hover:underline"
          >
            {event.person_name || "Unnamed candidate"}
          </HoverPrefetchLink>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-label-secondary">
          {event.location ? (
            <span className="inline-flex min-w-0 items-center gap-1">
              <IconMarkerPin01 className="size-3.5 shrink-0 text-label-tertiary" aria-hidden />
              <span className="truncate">{event.location}</span>
            </span>
          ) : null}
          {staff ? (
            <span className="inline-flex min-w-0 items-center gap-1">
              <IconUser02 className="size-3.5 shrink-0 text-label-tertiary" aria-hidden />
              <span className="truncate">
                {event.step_key === "road_test" ? "Examiner" : "Instructor"}: {staff}
              </span>
            </span>
          ) : null}
          {event.sub_line ? <span className="truncate">{event.sub_line}</span> : null}
        </div>
      </div>

      <div className="sm:justify-self-end">
        <OutlineStatusBadge
          label={event.state_label}
          className={SCHEDULE_STATE_CLASS[event.state] ?? "text-label-secondary"}
        />
      </div>
    </li>
  );
}

/** Day blocks: a heading per day, then that day's events as rows in a card. */
export function ScheduleAgenda({ days, scopeKey }: { days: ScheduleDay[]; scopeKey: string }) {
  return (
    <div className="flex flex-col gap-4">
      {days.map((day) => (
        <section
          key={day.key}
          aria-label={formatDayHeading(day.key)}
          className="flex flex-col gap-2"
        >
          <h2 className="flex items-center gap-2 text-sm font-medium text-label">
            {formatDayHeading(day.key)}
            <span className="text-xs font-normal text-label-tertiary">
              {day.events.length} {day.events.length === 1 ? "event" : "events"}
            </span>
          </h2>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {day.events.map((event) => (
              <ScheduleEventRow key={event.uuid} event={event} scopeKey={scopeKey} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
