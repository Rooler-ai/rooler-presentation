import type { SafetyTone } from "./tone";

/** Which sources an inspection (or crash) row has (handoff 00, "record_source"). */
export type SafetyRecordSource = "both" | "fmcsa_only" | "report_only" | "not_ours";

/** Chip text from the spec (handoff 00) and tone from the Inspections legend. */
export const SAFETY_RECORD_SOURCE_META: Record<
  SafetyRecordSource,
  { label: string; tone: SafetyTone }
> = {
  both: { label: "FMCSA and report", tone: "neutral" },
  fmcsa_only: { label: "Only on FMCSA", tone: "warning" },
  report_only: { label: "Waiting on FMCSA", tone: "info" },
  not_ours: { label: "Not our truck", tone: "danger" },
};

export const isSafetyRecordSource = (value: unknown): value is SafetyRecordSource =>
  typeof value === "string" && Object.hasOwn(SAFETY_RECORD_SOURCE_META, value);
