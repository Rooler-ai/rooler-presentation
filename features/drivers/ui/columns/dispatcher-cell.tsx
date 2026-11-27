"use client";

import { ManagerCell } from "@/entities/team";
import type { TeamSummary } from "@/entities/team";

interface DispatcherCellProps {
  dispatcherName: string;
  managingTeam: TeamSummary | null;
  /** Empty when the driver has no dispatcher — the name then stays plain text. */
  dispatcherId?: string;
}

/** The person's name, or the managing team's avatar group (name + roster on hover). */
export function DispatcherCell({
  dispatcherName,
  managingTeam,
  dispatcherId,
}: DispatcherCellProps) {
  return (
    <div className="flex min-w-0 items-center pr-2">
      <ManagerCell
        dispatcherName={dispatcherName}
        dispatcherUuid={dispatcherId}
        team={managingTeam}
        className="min-w-0 flex-1"
      />
    </div>
  );
}
