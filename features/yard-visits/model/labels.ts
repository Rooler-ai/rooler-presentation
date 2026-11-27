import { YardVisitCreatePurpose } from "@/shared/api/generated/models";

/**
 * The form needs the purposes before any visit exists. Rows and checklists
 * carry the server's own `purpose_label`; these mirror its `PURPOSE_LABELS`.
 */
export const YARD_VISIT_PURPOSE_OPTIONS: ReadonlyArray<{
  value: YardVisitCreatePurpose;
  label: string;
}> = [
  { value: YardVisitCreatePurpose.truck_change, label: "Change truck" },
  { value: YardVisitCreatePurpose.vacation_drop_off, label: "Vacation drop-off" },
  { value: YardVisitCreatePurpose.separation_drop_off, label: "Leaving and drop-off" },
  { value: YardVisitCreatePurpose.pick_up_truck, label: "Pick up the truck" },
  { value: YardVisitCreatePurpose.repair, label: "Repair" },
  { value: YardVisitCreatePurpose.equipment_or_documents, label: "Equipment or documents" },
  { value: YardVisitCreatePurpose.gps_or_camera_install, label: "GPS or camera install" },
  { value: YardVisitCreatePurpose.retraining, label: "Re-training" },
  { value: YardVisitCreatePurpose.other, label: "Other" },
];

/** The API sends the raw status only; this is its one label and dot. */
export const YARD_VISIT_STATUS_CONFIG = [
  { value: "planned", label: "Planned", color: "var(--accent-blue)" },
  { value: "arrived", label: "Arrived", color: "var(--accent-green)" },
  { value: "no_show", label: "No-show", color: "var(--accent-red)" },
  { value: "canceled", label: "Canceled", color: "var(--label-tertiary)" },
] as const;

export const yardVisitStatusInfo = (status: string) =>
  YARD_VISIT_STATUS_CONFIG.find((entry) => entry.value === status) ?? {
    value: status,
    label: status,
    color: "var(--label-tertiary)",
  };
