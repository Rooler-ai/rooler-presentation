"use client";

import {
  DetailFactStrip,
  DetailSideCard,
  DetailSideCardRow,
  OutlineStatusBadge,
} from "@/shared/ui";
import { voiceCallOwnerLabel } from "@/entities/voice-assistant";

import type { CallBatchRollup } from "../../api/requests";
import type { CallBatchRead } from "../../model/types";

export interface BatchDetailRailProps {
  batch: CallBatchRead;
  /** Live aggregates from `GET /voice/batches/{uuid}` — shape is open; known keys get labels. */
  rollup?: CallBatchRollup;
}

/**
 * The batch page's right rail (Figma 3388:77244): a Progress card — dispatched
 * counter over a bar, then the Total / Completed / Failed strip — and the
 * rollup as label → value rows (Total cost, Avg duration, Success rate, …).
 */
export function BatchDetailRail({ batch, rollup }: BatchDetailRailProps) {
  const total = batch.total_calls ?? 0;
  const completed = batch.completed_calls ?? 0;
  const failed = batch.failed_calls ?? 0;
  const dispatched = completed + failed;
  const skipped = readSkippedTargets(batch.skipped_targets);
  const progress = total > 0 ? Math.round((dispatched / total) * 100) : 0;

  return (
    <>
      <DetailSideCard title="Progress" contentClassName="gap-2" divider={false}>
        <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface-secondary p-4">
          <div className="flex items-center justify-between text-sm/5 font-medium text-label-tertiary">
            <span>
              {dispatched} of {total} dispatched
            </span>
            <span className="tabular-nums">{progress}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-xl bg-surface-tertiary">
            <div
              className="h-full bg-primary transition-[width]"
              style={{ width: `${progress}%` }}
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
        </div>
        <DetailFactStrip
          items={[
            { label: "Total", value: total },
            { label: "Completed", value: completed },
            { label: "Failed", value: failed },
          ]}
        />
      </DetailSideCard>

      <section className="flex flex-1 flex-col gap-2 bg-surface px-4 pt-3 pb-4">
        {rollupRows(rollup).map(([label, value]) => (
          <DetailSideCardRow key={label} label={`${label} :`} labelClassName="w-[152px]">
            {value}
          </DetailSideCardRow>
        ))}
        <DetailSideCardRow label="Created :" labelClassName="w-[152px]">
          {fmtDateTime(batch.created_at)}
        </DetailSideCardRow>
        <DetailSideCardRow label="Source :" labelClassName="w-[152px]">
          {batch.schedule_uuid ? (
            <OutlineStatusBadge label="Scheduled" className="text-primary" />
          ) : (
            <OutlineStatusBadge label="Manual" className="text-label-secondary" />
          )}
        </DetailSideCardRow>
        {batch.schedule_uuid ? (
          <DetailSideCardRow label="Scheduled for :" labelClassName="w-[152px]">
            {fmtDateTime(batch.scheduled_for)}
          </DetailSideCardRow>
        ) : null}
        {skipped.length > 0 ? (
          <div className="mt-2 flex flex-col gap-1.5 rounded-xl border border-line bg-surface-secondary p-3">
            <p className="text-sm/5 font-medium text-label-tertiary">
              Skipped {skipped.length} target{skipped.length === 1 ? "" : "s"}
            </p>
            {skipped.map((t, i) => (
              <p key={i} className="flex items-center justify-between gap-2 text-sm/5">
                <span className="truncate font-medium text-label">
                  {t.to_number ??
                    `${voiceCallOwnerLabel(t.owner_type)} ${(t.owner_uuid ?? "").slice(0, 8)}`}
                </span>
                <span className="shrink-0 text-label-secondary">{fmtSkipReason(t.reason)}</span>
              </p>
            ))}
          </div>
        ) : null}
      </section>
    </>
  );
}

/** Labels for the rollup keys the backend documents; anything else is humanised from its key. */
const ROLLUP_LABELS: Record<string, string> = {
  total: "Total",
  completed: "Completed",
  failed: "Failed",
  total_cost: "Total cost",
  avg_duration_seconds: "Avg duration seconds",
  success_count: "Success count",
  success_rate: "Success rate",
};

function rollupRows(rollup?: CallBatchRollup): [string, string][] {
  if (!rollup) return [];
  return Object.entries(rollup)
    .filter(([, v]) => v == null || typeof v === "number" || typeof v === "string")
    .map(([key, value]) => [
      ROLLUP_LABELS[key] ?? key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
      fmtRollupValue(key, value),
    ]);
}

function fmtRollupValue(key: string, value: unknown): string {
  if (value == null) return "-";
  if (typeof value === "number") {
    if (key.includes("cost")) return `$${value.toFixed(2)}`;
    if (key.includes("rate")) return `${Math.round(value <= 1 ? value * 100 : value)}%`;
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  }
  return String(value);
}

function fmtDateTime(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleString("en-US");
}

interface SkippedTarget {
  owner_type: string | null;
  owner_uuid: string | null;
  to_number: string | null;
  reason: string | null;
}

/** `skipped_targets` is untyped in the spec (`{[k]: unknown}[]`) — pick the documented keys. */
function readSkippedTargets(raw: CallBatchRead["skipped_targets"]): SkippedTarget[] {
  return (raw ?? []).map((t) => ({
    owner_type: typeof t.owner_type === "string" ? t.owner_type : null,
    owner_uuid: typeof t.owner_uuid === "string" ? t.owner_uuid : null,
    to_number: typeof t.to_number === "string" ? t.to_number : null,
    reason: typeof t.reason === "string" ? t.reason : null,
  }));
}

const SKIP_REASON_LABEL: Record<string, string> = {
  record_not_found: "Record not found",
  no_valid_phone: "No valid phone",
  duplicate_number: "Duplicate number",
};

function fmtSkipReason(reason: string | null) {
  if (!reason) return "Skipped";
  return SKIP_REASON_LABEL[reason] ?? reason.replace(/_/g, " ");
}
