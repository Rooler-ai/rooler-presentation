import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";
import { OutlineStatusBadge } from "@/shared/ui";
import { IconAlertTriangle } from "@/shared/ui/icons";

import {
  roadAlertDistanceLabel,
  roadAlertFacts,
  roadAlertStatusLabel,
  roadAlertTitle,
} from "../lib/labels";
import type { RoadAlertHazard } from "../model/hazard";
import { RoadAlertStageSteps, type RoadAlertTone } from "./road-alert-stage-steps";

const ICON_CLASS: Record<RoadAlertTone, string> = {
  critical: "bg-accent-red text-white",
  active: "bg-accent-orange/10 text-accent-orange",
  past: "bg-surface-tertiary text-label-tertiary",
};

const STAGE_CHIP_CLASS: Record<RoadAlertTone, string> = {
  critical: "border-accent-red text-accent-red",
  active: "border-accent-orange text-accent-orange",
  past: "text-label-secondary",
};

/**
 * One hazard as a list row: what it is, its facts in US units, how far ahead
 * and when — and where it stands (Ahead → Reached → Passed). A critical hazard
 * that is still ahead is tinted red with a filled icon; once passed it keeps
 * only its "Critical" chip.
 *
 * `compact` (the truck page's card) swaps the three-step path for a chip with
 * the current stage, so the row survives a one-third-width column.
 */
export function RoadAlertHazardRow({
  hazard,
  active,
  now,
  compact = false,
  badge,
}: {
  hazard: RoadAlertHazard;
  /** `useRoadAlertHazards().isActive(hazard)` — decided by the list, so order and look agree. */
  active: boolean;
  /** The clock "Today / Yesterday" is read against. */
  now: number;
  compact?: boolean;
  /** An extra chip after the title — the load page names the trip on a split load. */
  badge?: ReactNode;
}) {
  const tone: RoadAlertTone = !active ? "past" : hazard.isCritical ? "critical" : "active";
  const meta = [
    ...roadAlertFacts(hazard),
    roadAlertDistanceLabel(hazard),
    formatRelativeDayTime(hazard.recordedAt, new Date(now)),
  ].filter(Boolean);

  return (
    <li
      className={cn(
        "flex gap-3 px-3 py-2.5",
        compact ? "items-center" : "flex-wrap items-start sm:flex-nowrap",
        tone === "critical" && "bg-accent-red/10",
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full",
          ICON_CLASS[tone],
        )}
      >
        <IconAlertTriangle className="size-4" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm/6 font-medium text-label">{roadAlertTitle(hazard)}</p>
          {hazard.isCritical ? (
            <OutlineStatusBadge
              label="Critical"
              className="shrink-0 border-accent-red text-accent-red"
            />
          ) : null}
          {hazard.isDefaultTruck ? (
            <span title="The driver app checked this against a default truck, not this truck's own dimensions">
              <OutlineStatusBadge label="Default truck" className="shrink-0 text-label-secondary" />
            </span>
          ) : null}
          {badge}
        </div>
        <p className="text-xs/4.5 font-medium text-label-tertiary">{meta.join(" · ")}</p>
      </div>
      {compact ? (
        <OutlineStatusBadge
          label={roadAlertStatusLabel(hazard)}
          className={cn("shrink-0", STAGE_CHIP_CLASS[tone])}
        />
      ) : (
        <RoadAlertStageSteps hazard={hazard} tone={tone} />
      )}
    </li>
  );
}
