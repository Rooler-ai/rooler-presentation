"use client";

import { useMemo } from "react";

import { useCompensationsQuery } from "@/entities/compensations";
import { SafetyFigureCards, SafetyFigureCardsSkeleton } from "@/entities/safety";
import type { CloseOutRead, InspectionRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { inspectionFigureCards } from "../../../lib/inspection-main";

/**
 * The Main tab's four cards (Figma 5985:72326) — Violations, Repaired, Sign
 * by, Driver charge — on the record kit's figure cards. Driver charges are
 * payroll data: read only with `ap_payroll:read` (the card says so without).
 * Bars until the close-out and the charges are in, so no card jumps.
 */
export function InspectionFigureCards({
  inspection,
  closeOut,
  closeOutPending,
}: {
  inspection: InspectionRead;
  closeOut: CloseOutRead | undefined;
  closeOutPending: boolean;
}) {
  const canReadPayroll = useCan(PERMISSIONS.AP_PAYROLL_READ);
  const charges = useCompensationsQuery("inspection", canReadPayroll ? inspection.uuid : null);
  const cards = useMemo(
    () => inspectionFigureCards(inspection, closeOut, canReadPayroll ? (charges.data ?? []) : null),
    [inspection, closeOut, canReadPayroll, charges.data],
  );

  if (closeOutPending || (canReadPayroll && charges.isPending))
    return <SafetyFigureCardsSkeleton />;
  return <SafetyFigureCards label="Inspection at a glance" cards={cards} />;
}
