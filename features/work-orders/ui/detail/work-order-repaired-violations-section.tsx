"use client";

import { formatDate } from "@/shared/lib/format";
import { EntityLink } from "@/shared/ui";

import type { RepairedViolationRef } from "../../model/types";
import { repairedViolationInspectionLabel } from "../../lib/formatters";

/**
 * "Repaired violations" on the work order detail page: the roadside-inspection
 * violations whose repair this work order recorded (linked by hand from the
 * close-out, or recorded automatically when the work order completed). Each
 * names its code and description, when it was repaired, and links to its
 * inspection. Renders nothing when the work order repaired none.
 */
export function WorkOrderRepairedViolationsSection({
  violations,
}: {
  violations: readonly RepairedViolationRef[] | undefined;
}) {
  if (!violations || violations.length === 0) return null;

  return (
    <section className="flex flex-col gap-2 bg-surface p-3">
      <h3 className="text-lg/6 font-semibold text-label">Repaired violations</h3>
      <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line">
        {violations.map((violation) => (
          <li key={violation.uuid} className="flex flex-col gap-0.5 px-3 py-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="text-sm/5 font-semibold text-label">{violation.code}</p>
              {violation.repaired_on ? (
                <span className="text-xs/4 font-medium text-label-tertiary">
                  Repaired {formatDate(violation.repaired_on)}
                </span>
              ) : null}
            </div>
            {violation.description ? (
              <p className="text-sm/5 font-medium text-label-secondary">{violation.description}</p>
            ) : null}
            <EntityLink
              href={`/safety/inspection/${violation.inspection_uuid}`}
              className="self-start text-sm/5"
            >
              {repairedViolationInspectionLabel(violation)}
            </EntityLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
