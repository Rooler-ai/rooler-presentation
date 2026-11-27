import type { SafetyChangedArea } from "@/shared/realtime/types";

/** A Safety board, as the `safety.changed` signal names it (handoff 00). */
export type SafetyArea = SafetyChangedArea;

export const SAFETY_AREAS = [
  "inspections",
  "violations",
  "crashes",
  "disputes",
  "compliance",
  "claims",
  "incident_files",
  "legal_hold",
  "summary",
  "events",
  "pay_decisions",
  "citations",
] as const satisfies readonly SafetyArea[];

export const isSafetyArea = (value: unknown): value is SafetyArea =>
  typeof value === "string" && (SAFETY_AREAS as readonly string[]).includes(value);
