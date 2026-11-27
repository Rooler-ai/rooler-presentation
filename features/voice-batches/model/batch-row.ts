import type { CallBatchRead } from "./types";

export interface BatchRow {
  id: string;
  name: string;
  goal: string;
  provider: string;
  status: string;
  total: number;
  completed: number;
  failed: number;
  progress: number;
  createdAt: string;
  /** Set when a recurring schedule's tick created the batch (BAC-371). */
  scheduleUuid: string | null;
  /** The cadence slot the run was for — formatted; "" when manual. */
  scheduledFor: string;
}

const fmtDate = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

export function mapApiBatchToRow(b: CallBatchRead): BatchRow {
  const total = b.total_calls ?? 0;
  const completed = b.completed_calls ?? 0;
  const failed = b.failed_calls ?? 0;
  return {
    id: b.uuid,
    name: b.name ?? "Untitled batch",
    goal: b.goal ?? "",
    provider: b.provider ?? "—",
    status: b.status,
    total,
    completed,
    failed,
    progress: total > 0 ? Math.round(((completed + failed) / total) * 100) : 0,
    createdAt: fmtDate(b.created_at),
    scheduleUuid: b.schedule_uuid ?? null,
    scheduledFor: b.schedule_uuid ? fmtDate(b.scheduled_for) : "",
  };
}
