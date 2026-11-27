/**
 * Inspection Violations API — the FMCSA citations transcribed from the
 * report. Fully generated: list/create/update/delete all live under
 * `/safety/inspections/{uuid}/violations`.
 */
import {
  inspectionsListInspectionViolations,
  inspectionsCreateInspectionViolation,
  inspectionsUpdateInspectionViolation,
  inspectionsDeleteInspectionViolation,
} from "@/shared/api/generated/inspections/inspections";
import type {
  InspectionViolationCreate,
  InspectionViolationRead,
  InspectionViolationUpdate,
} from "@/shared/api/generated/models";

export const inspectionViolationsApi = {
  list: (inspectionUuid: string): Promise<InspectionViolationRead[]> =>
    inspectionsListInspectionViolations(inspectionUuid),

  create: (
    inspectionUuid: string,
    body: InspectionViolationCreate,
  ): Promise<InspectionViolationRead> => inspectionsCreateInspectionViolation(inspectionUuid, body),

  update: (
    inspectionUuid: string,
    violationUuid: string,
    body: InspectionViolationUpdate,
  ): Promise<InspectionViolationRead> =>
    inspectionsUpdateInspectionViolation(inspectionUuid, violationUuid, body),

  remove: async (inspectionUuid: string, violationUuid: string): Promise<void> => {
    await inspectionsDeleteInspectionViolation(inspectionUuid, violationUuid);
  },
};
