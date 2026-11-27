import { cn } from "@/shared/lib/cn";

import { roadAlertStageLabel, roadAlertStatusLabel } from "../lib/labels";
import { transitionAt, type RoadAlertHazard } from "../model/hazard";
import { ROAD_ALERT_STAGES } from "../model/road-alert";

const timeFormatter = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

const timeOf = (iso: string | undefined): string | null => {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : timeFormatter.format(date);
};

export type RoadAlertTone = "critical" | "active" | "past";

/** Colour of the steps the hazard has been through. */
const DONE_DOT: Record<RoadAlertTone, string> = {
  critical: "border-accent-red bg-accent-red",
  active: "border-accent-orange bg-accent-orange",
  past: "border-label-tertiary bg-label-tertiary",
};

const DONE_LINE: Record<RoadAlertTone, string> = {
  critical: "bg-accent-red",
  active: "bg-accent-orange",
  past: "bg-label-tertiary",
};

/**
 * A hazard's path — Ahead → Reached → Passed — as three dots with the stages
 * it has been through filled in, and under each the time it got there. A stage
 * the phone never reported (it can jump from Ahead to Passed) is filled
 * without a time. An unknown status shows as a word instead of a position.
 */
export function RoadAlertStageSteps({
  hazard,
  tone,
  className,
}: {
  hazard: RoadAlertHazard;
  tone: RoadAlertTone;
  className?: string;
}) {
  const current = hazard.stage ? ROAD_ALERT_STAGES.indexOf(hazard.stage) : -1;
  const label = `Stage: ${roadAlertStatusLabel(hazard)}`;

  if (current === -1) {
    return (
      <p className={cn("text-xs/4.5 font-medium text-label-secondary", className)}>
        {roadAlertStatusLabel(hazard)}
      </p>
    );
  }

  return (
    <ol aria-label={label} className={cn("flex shrink-0 items-start", className)}>
      {ROAD_ALERT_STAGES.map((stage, index) => {
        const done = index <= current;
        const time = timeOf(transitionAt(hazard, stage)?.recorded_at);
        return (
          <li
            key={stage}
            aria-current={index === current ? "step" : undefined}
            className="flex w-16 flex-col items-center gap-1"
          >
            <span className="flex w-full items-center">
              <span
                aria-hidden
                className={cn(
                  "h-0.5 flex-1",
                  index === 0 ? "invisible" : done ? DONE_LINE[tone] : "bg-line",
                )}
              />
              <span
                aria-hidden
                className={cn(
                  "size-2.5 shrink-0 rounded-full border-2",
                  done ? DONE_DOT[tone] : "border-line bg-surface",
                  index === current && "size-3",
                )}
              />
              <span
                aria-hidden
                className={cn(
                  "h-0.5 flex-1",
                  index === ROAD_ALERT_STAGES.length - 1
                    ? "invisible"
                    : index < current
                      ? DONE_LINE[tone]
                      : "bg-line",
                )}
              />
            </span>
            <span
              className={cn(
                "text-xs/4 font-medium",
                index === current ? "text-label" : "text-label-tertiary",
              )}
            >
              {roadAlertStageLabel(stage)}
            </span>
            {time ? (
              <span className="text-[11px]/3.5 font-medium text-label-tertiary tabular-nums">
                {time}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
