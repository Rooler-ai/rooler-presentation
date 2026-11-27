import { formatCadence, normalizeRunAt, scheduleInstantToDate } from "@/entities/voice-assistant";

import type { CallScheduleRead } from "./types";

export interface ScheduleRow {
  id: string;
  name: string;
  assistantName: string;
  assistantUuid: string;
  /** "Mon, Thu · 09:00 CDT" */
  cadence: string;
  recipients: number;
  isActive: boolean;
  nextRunAt: string;
  lastRunAt: string;
  runsCount: number;
  lastBatchUuid: string | null;
  lastSkippedReason: string | null;
  /** The record, for the edit dialog. */
  raw: CallScheduleRead;
}

const fmtInstant = (iso?: string | null) => {
  const d = scheduleInstantToDate(iso);
  return d
    ? d.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
};

export function mapApiScheduleToRow(s: CallScheduleRead): ScheduleRow {
  return {
    id: s.uuid,
    name: s.name,
    assistantName: s.assistant?.name ?? "—",
    assistantUuid: s.assistant_uuid,
    cadence: formatCadence({ ...s, run_at: normalizeRunAt(s.run_at) }),
    recipients: s.targets_count ?? s.targets?.length ?? 0,
    isActive: s.is_active,
    nextRunAt: s.is_active ? fmtInstant(s.next_run_at) : "Paused",
    lastRunAt: fmtInstant(s.last_run_at),
    runsCount: s.runs_count ?? 0,
    lastBatchUuid: s.last_batch_uuid ?? null,
    lastSkippedReason: s.last_skipped_reason ?? null,
    raw: s,
  };
}
