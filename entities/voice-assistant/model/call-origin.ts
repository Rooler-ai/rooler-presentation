import type { VoiceCallRead } from "@/shared/api/generated/models";

export type CallOrigin = "manual" | "batch" | "scheduled";

/**
 * Where a call came from: placed by hand, by a one-shot batch, or by a
 * recurring schedule's tick. A scheduled run is also a batch, so the schedule
 * marker (`metadata.schedule_uuid`, BAC-371 §3) wins over `batch_id`.
 */
export function getCallOrigin(call: Pick<VoiceCallRead, "batch_id" | "metadata">): {
  origin: CallOrigin;
  scheduleUuid: string | null;
} {
  const scheduleUuid =
    typeof call.metadata?.schedule_uuid === "string" ? call.metadata.schedule_uuid : null;
  if (scheduleUuid) return { origin: "scheduled", scheduleUuid };
  if (call.batch_id != null) return { origin: "batch", scheduleUuid: null };
  return { origin: "manual", scheduleUuid: null };
}

export const CALL_ORIGIN_LABEL: Record<CallOrigin, string> = {
  manual: "Manual",
  batch: "Batch",
  scheduled: "Scheduled",
};

/** Text colour for the origin's outline pill — scheduled stands out, manual stays quiet. */
export const CALL_ORIGIN_TEXT_CLASS: Record<CallOrigin, string> = {
  manual: "text-label-secondary",
  batch: "text-label",
  scheduled: "text-primary",
};
