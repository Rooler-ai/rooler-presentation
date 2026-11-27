"use client";

import type { ViolationRepairRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

import { repairedByKindLabel } from "../../model/close-out";

const UNIT_SLOT_LABEL: Record<string, string> = { truck: "Truck", trailer: "Trailer" };

/** "Repaired Oct 19, 2026 by Our shop · Houston yard shop" — or what's missing. */
const repairLine = (violation: ViolationRepairRead): string => {
  if (!violation.repaired_on) return "Not repaired yet";
  const who = [repairedByKindLabel(violation.repaired_by_kind), violation.repaired_by_label?.trim()]
    .filter(Boolean)
    .join(" · ");
  return `Repaired ${formatDate(violation.repaired_on)}${who ? ` by ${who}` : ""}`;
};

/**
 * The vehicle defects the signature covers — code, description, the unit, and
 * when and by whom each was repaired. Driver violations need no repair and are
 * left out (the backend never asks to certify them).
 */
export function CloseOutCertifyDefects({ violations }: { violations: ViolationRepairRead[] }) {
  if (violations.length === 0) {
    return (
      <p className="text-sm/5 font-medium text-label-tertiary">
        This inspection has no vehicle defects to certify.
      </p>
    );
  }
  return (
    <ul
      aria-label="Repaired vehicle defects"
      className="divide-y divide-line rounded-2xl border border-line"
    >
      {violations.map((violation) => {
        const unit = UNIT_SLOT_LABEL[violation.unit_slot];
        const repaired = Boolean(violation.repaired_on);
        return (
          <li key={violation.uuid} className="flex flex-col gap-0.5 p-3">
            <p className="text-sm/5 font-semibold text-label">
              {violation.code}
              {violation.description ? (
                <span className="font-medium text-label-secondary"> — {violation.description}</span>
              ) : null}
            </p>
            {unit || violation.location_detail ? (
              <p className="text-sm/5 font-medium text-label-tertiary">
                {[unit, violation.location_detail].filter(Boolean).join(" · ")}
              </p>
            ) : null}
            <p
              className={
                repaired
                  ? "text-sm/5 font-medium text-label-secondary"
                  : "text-sm/5 font-semibold text-accent-red"
              }
            >
              {repairLine(violation)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
