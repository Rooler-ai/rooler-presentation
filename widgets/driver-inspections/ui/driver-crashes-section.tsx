"use client";

import type { CrashRead } from "@/shared/api/generated/models";
import { DetailPageSection } from "@/shared/ui/detail";

import {
  formatCalendarDate,
  formatPoints,
  inspectionPlaceLabel,
  linkedByLabel,
} from "../model/driver-inspections-format";

export type DriverCrashesSectionProps = {
  crashes: readonly CrashRead[];
};

/** "2 injuries · towaway", "1 fatality", or nothing for a property-damage-only crash. */
const crashOutcome = (crash: CrashRead): string => {
  const parts: string[] = [];
  if (crash.fatalities) {
    parts.push(`${crash.fatalities} ${crash.fatalities === 1 ? "fatality" : "fatalities"}`);
  }
  if (crash.injuries) {
    parts.push(`${crash.injuries} ${crash.injuries === 1 ? "injury" : "injuries"}`);
  }
  if (crash.towaway) parts.push("towaway");
  if (crash.hazmat_release) parts.push("hazmat release");
  return parts.join(" · ");
};

/**
 * The driver's crashes inside the same 24-month window — a short list under
 * the inspections. Renders nothing when he has none.
 */
export function DriverCrashesSection({ crashes }: DriverCrashesSectionProps) {
  if (crashes.length === 0) return null;

  return (
    <DetailPageSection title="Crashes">
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {crashes.map((crash) => {
          const outcome = crashOutcome(crash);
          return (
            <li key={crash.uuid} className="flex items-start justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-label">
                  {formatCalendarDate(crash.occurred_on)}
                  <span className="ml-2 font-normal text-label-secondary">
                    {inspectionPlaceLabel(crash)}
                  </span>
                </p>
                <p className="text-xs/5 text-label-tertiary">
                  {[
                    crash.report_number ? `Report ${crash.report_number}` : null,
                    crash.truck?.truck_number ? `Truck ${crash.truck.truck_number}` : null,
                    outcome || null,
                    crash.preventability,
                    crash.linked_by ? linkedByLabel(crash.linked_by) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {crash.source_line ? (
                  <p className="text-xs/5 text-label-tertiary">{crash.source_line}</p>
                ) : null}
              </div>
              <span className="shrink-0 text-sm font-semibold text-label tabular-nums">
                {crash.points != null ? `${formatPoints(crash.points)} pts` : "—"}
              </span>
            </li>
          );
        })}
      </ul>
    </DetailPageSection>
  );
}
