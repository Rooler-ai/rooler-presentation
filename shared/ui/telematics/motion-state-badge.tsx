"use client";

import { TableStatusDot } from "@/shared/ui/table-cells";
import { capitalize } from "@/shared/lib/format";

/** Gateway vocabulary, not ours: `idle` and `idling` both come off the wire. */
function motionStateColor(state: string): string {
  switch (state) {
    case "moving":
      return "#10b981";
    case "idle":
    case "idling":
      return "#f59e0b";
    default:
      return "#6b7280";
  }
}

export interface MotionStateBadgeProps {
  /** Raw `motion_state` off the read model — `null` when the unit has no telematics. */
  state?: string | null;
}

/**
 * Dot + label for a vehicle's live motion state (moving / idling / stopped),
 * the "Fleet status" column on the trucks and trailers boards.
 *
 * Takes the raw API value and title-cases it here, so a row model can keep
 * `motion_state` unformatted and still filter/sort on the same string the
 * backend uses. No state at all is a dash, not a grey "Stopped": a unit
 * without a gateway is untracked, which is not the same as one standing still.
 */
export function MotionStateBadge({ state }: MotionStateBadgeProps) {
  if (!state) return <span className="text-sm text-muted-foreground">—</span>;

  const normalized = state.toLowerCase();

  return (
    <div className="flex items-center gap-2">
      <TableStatusDot color={motionStateColor(normalized)} />
      <span className="text-sm">{capitalize(normalized)}</span>
    </div>
  );
}
