"use client";

import { StatusBadge } from "@/shared/ui";
import { EMPLOYMENT_STATUS_BADGE } from "../../model/status-config";

interface EmploymentStatusCellProps {
  status: string;
}

/**
 * Employment status as an outline badge (green / gray / orange) — same look as
 * the AP status badges. Display-only: the status is DERIVED from the driver's
 * active contract (backend moved employment to DriverContract), so it can't be
 * toggled here — it changes by creating/terminating a contract.
 */
export function EmploymentStatusCell({ status }: EmploymentStatusCellProps) {
  const key = status.toLowerCase();
  const cfg = EMPLOYMENT_STATUS_BADGE[key] ?? {
    label: status,
    className: "border-slate-200 bg-slate-50 text-slate-600",
    dotColor: "#64748b",
  };

  return <StatusBadge label={cfg.label} color={cfg.dotColor} />;
}
