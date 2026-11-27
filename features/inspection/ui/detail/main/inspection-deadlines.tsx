"use client";

import { useMemo } from "react";

import { SafetyDeadlinesPanel } from "@/entities/safety";
import type { CloseOutRead, InspectionRead } from "@/shared/api/generated/models";

import { inspectionDeadlines } from "../../../lib/inspection-main";

/**
 * Deadlines (Figma 5985:72386) on the record kit's panel — the claim's, with
 * a pill per row: the signature and the state's copy (15 days), a court date
 * ahead, how long the report stays on file.
 */
export function InspectionDeadlines({
  inspection,
  closeOut,
}: {
  inspection: InspectionRead;
  closeOut: CloseOutRead | undefined;
}) {
  const { rows, chip } = useMemo(
    () => inspectionDeadlines(inspection, closeOut),
    [inspection, closeOut],
  );
  return <SafetyDeadlinesPanel name="inspection-main-deadlines" rows={rows} chip={chip} />;
}
