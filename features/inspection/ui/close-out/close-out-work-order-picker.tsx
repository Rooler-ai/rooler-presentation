"use client";

import type { RepairWorkOrderCandidate } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { titleCase } from "@/shared/lib/format";
import { OutlineStatusBadge } from "@/shared/ui";

import {
  workOrderCandidateLine,
  workOrderStatusTone,
  workOrderTasksSummary,
} from "../../lib/close-out";
import { CLOSE_OUT_TONE_PILL_CLASS } from "../../model/close-out";

/**
 * The "From a work order" picker of the repair dialog: the unit's open work
 * orders and those completed since the inspection, newest first — one radio
 * card each with its number, status, when it was completed and who did it,
 * what its tasks were, and the backend's "Suggested" badge with its reason.
 */
export function CloseOutWorkOrderPicker({
  candidates,
  value,
  onChange,
  disabled,
  error,
}: {
  candidates: readonly RepairWorkOrderCandidate[];
  value: string;
  onChange: (workOrderUuid: string) => void;
  disabled?: boolean;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm/5 font-medium text-label-secondary">Repaired under</p>
      {candidates.length === 0 ? (
        <p className="rounded-2xl bg-surface-secondary p-3 text-sm/5 font-medium text-label-secondary">
          This unit has no open work orders and none completed since the inspection. Enter the
          details instead.
        </p>
      ) : (
        <div
          role="radiogroup"
          aria-label="Work order"
          className="flex max-h-72 flex-col gap-1.5 overflow-y-auto"
        >
          {candidates.map((candidate) => {
            const selected = candidate.uuid === value;
            const tasks = workOrderTasksSummary(candidate.tasks);
            return (
              <button
                key={candidate.uuid}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={disabled}
                onClick={() => onChange(candidate.uuid)}
                className={cn(
                  "flex flex-col gap-0.5 rounded-xl border px-3 py-2 text-left transition-colors disabled:opacity-60",
                  selected
                    ? "border-accent-blue bg-surface-secondary"
                    : "border-line bg-surface hover:bg-surface-secondary",
                )}
              >
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm/5 font-semibold text-label">
                    {candidate.work_order_number || "Work order"}
                  </span>
                  <OutlineStatusBadge
                    label={titleCase(candidate.status)}
                    className={CLOSE_OUT_TONE_PILL_CLASS[workOrderStatusTone(candidate.status)]}
                  />
                  {candidate.suggested ? (
                    <OutlineStatusBadge
                      label="Suggested"
                      className={cn("ml-auto", CLOSE_OUT_TONE_PILL_CLASS.ok)}
                    />
                  ) : null}
                </span>
                <span className="text-xs/4 font-medium text-label-tertiary">
                  {workOrderCandidateLine(candidate)}
                  {candidate.files_count
                    ? ` · ${candidate.files_count} ${candidate.files_count === 1 ? "file" : "files"}`
                    : ""}
                </span>
                {tasks ? (
                  <span className="text-sm/5 font-medium text-label-secondary">{tasks}</span>
                ) : null}
                {candidate.suggested && candidate.reason ? (
                  <span className="text-xs/4 font-medium text-accent-green">
                    {candidate.reason}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}
      {error ? (
        <p role="alert" className="text-sm/5 font-medium text-accent-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}
