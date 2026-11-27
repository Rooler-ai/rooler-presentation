import {
  DataQAnswer,
  Frequency,
  InspectionLevel,
  InspectionType,
} from "@/shared/api/generated/models";

export interface SelectOption {
  value: string;
  label: string;
  color: string;
}

export const INSPECTION_TYPE_OPTIONS: SelectOption[] = [
  { value: InspectionType.inspection, label: "Inspection", color: "#105293" },
  { value: InspectionType.roadside, label: "Roadside", color: "#0ea5e9" },
  { value: InspectionType.terminal, label: "Terminal", color: "#8b5cf6" },
  { value: InspectionType.compliance_review, label: "Compliance Review", color: "#e97316" },
  { value: InspectionType.audit, label: "Audit", color: "#10b981" },
  { value: InspectionType.other, label: "Other", color: "#6b7280" },
];

export const INSPECTION_FREQUENCY_OPTIONS: SelectOption[] = [
  { value: Frequency.one_time, label: "One Time", color: "#6b7280" },
  { value: Frequency.daily, label: "Daily", color: "#0ea5e9" },
  { value: Frequency.weekly, label: "Weekly", color: "#105293" },
  { value: Frequency.monthly, label: "Monthly", color: "#8b5cf6" },
  { value: Frequency.quarterly, label: "Quarterly", color: "#e97316" },
  { value: Frequency.annual, label: "Annual", color: "#10b981" },
];

export const INSPECTION_LEVEL_OPTIONS: SelectOption[] = [
  { value: InspectionLevel.level_1, label: "Level 1", color: "#105293" },
  { value: InspectionLevel.level_2, label: "Level 2", color: "#0ea5e9" },
  { value: InspectionLevel.level_3, label: "Level 3", color: "#8b5cf6" },
  { value: InspectionLevel.level_4, label: "Level 4", color: "#e97316" },
  { value: InspectionLevel.level_5, label: "Level 5", color: "#f59e0b" },
  { value: InspectionLevel.level_6, label: "Level 6", color: "#dc2626" },
];

export const INSPECTION_DATA_Q_OPTIONS: SelectOption[] = [
  { value: DataQAnswer.yes, label: "Yes", color: "#10b981" },
  { value: DataQAnswer.no, label: "No", color: "#dc2626" },
  { value: DataQAnswer.pending, label: "Pending", color: "#b45309" },
  { value: DataQAnswer.not_applicable, label: "N/A", color: "#6b7280" },
];

const labelOf = (options: SelectOption[], value: string | null | undefined) =>
  options.find((o) => o.value === value)?.label ?? value ?? "";

export const getInspectionTypeLabel = (v?: string | null) => labelOf(INSPECTION_TYPE_OPTIONS, v);
export const getInspectionFrequencyLabel = (v?: string | null) =>
  labelOf(INSPECTION_FREQUENCY_OPTIONS, v);
export const getInspectionLevelLabel = (v?: string | null) => labelOf(INSPECTION_LEVEL_OPTIONS, v);
export const getInspectionDataQLabel = (v?: string | null) => labelOf(INSPECTION_DATA_Q_OPTIONS, v);
