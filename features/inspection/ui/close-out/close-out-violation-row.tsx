"use client";

import type { CloseOutRead, ViolationRepairRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatDate, titleCase } from "@/shared/lib/format";
import { EntityLink, OutlineStatusBadge } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconFileAttachment01, IconTool01 } from "@/shared/ui/icons";

import {
  canRecordRepair,
  isVehicleViolation,
  isViolationRepaired,
  violationRepairedLine,
  violationUnitLabel,
  workOrderStatusTone,
} from "../../lib/close-out";
import { CLOSE_OUT_TONE_PILL_CLASS, DEFECT_SOURCE_LABEL } from "../../model/close-out";

/**
 * One violation of the close-out: code, description, unit, the OOS pill and
 * where its repair stands. Not repaired → "Record repair" (`canUpdate`, never
 * once signed). Repaired → who / when / the note, the proof files, the work
 * order the repair completed, and the defects tied to it (the roadside issue
 * and any driver report of the same defect, with the driver's note). A driver
 * violation needs no repair and says so.
 */
export function CloseOutViolationRow({
  closeOut,
  violation,
  canUpdate,
  openingFileUuid,
  onRecordRepair,
  onOpenFile,
}: {
  closeOut: CloseOutRead;
  violation: ViolationRepairRead;
  canUpdate: boolean;
  /** The file being opened, if any. */
  openingFileUuid: string | null;
  onRecordRepair: () => void;
  onOpenFile: (fileUuid: string, name: string) => void;
}) {
  const { workOrderPageHref } = useEntityDetailUrlOpeners();
  const vehicle = isVehicleViolation(violation);
  const repaired = isViolationRepaired(violation);
  const unit = violationUnitLabel(violation);
  const files = violation.repair_files ?? [];
  const issues = violation.issues ?? [];
  const workOrder = violation.work_order;

  const statusPill = !vehicle ? (
    <OutlineStatusBadge label="Driver violation" wide className={CLOSE_OUT_TONE_PILL_CLASS.muted} />
  ) : repaired ? (
    <OutlineStatusBadge label="Repaired" wide showCheck className={CLOSE_OUT_TONE_PILL_CLASS.ok} />
  ) : (
    <OutlineStatusBadge
      label="Not repaired"
      wide
      className={CLOSE_OUT_TONE_PILL_CLASS[closeOut.overdue ? "bad" : "warn"]}
    />
  );

  return (
    <li className="flex flex-col gap-2 p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-sm/5 font-semibold text-label">{violation.code}</p>
            {statusPill}
            {violation.out_of_service ? (
              <OutlineStatusBadge
                label="Out of service"
                wide
                className={CLOSE_OUT_TONE_PILL_CLASS.bad}
              />
            ) : null}
          </div>
          {violation.description ? (
            <p className="text-sm/5 font-medium text-label">{violation.description}</p>
          ) : null}
          {unit || violation.location_detail ? (
            <p className="text-sm/5 font-medium text-label-tertiary">
              {[unit, violation.location_detail].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </div>

        {canUpdate && canRecordRepair(closeOut, violation) ? (
          <Button
            variant="outline"
            className="h-8 shrink-0 self-start rounded-[10px] px-3"
            onClick={onRecordRepair}
          >
            <IconTool01 className="size-4" aria-hidden="true" />
            Record repair
          </Button>
        ) : null}
      </div>

      {!vehicle ? (
        <p className="text-sm/5 font-medium text-label-secondary">
          Driver violation — no repair needed.
        </p>
      ) : null}

      {vehicle && repaired ? (
        <div className="flex flex-col gap-2 rounded-xl bg-surface-secondary p-3">
          <p className="text-sm/5 font-medium text-label">
            {violationRepairedLine(violation)}
            {violation.repair_note ? (
              <span className="text-label-secondary"> — {violation.repair_note}</span>
            ) : null}
          </p>
          {files.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label="Repair proof">
              {files.map((file) => {
                const name = file.original_filename || "Repair file";
                return (
                  <li key={file.uuid}>
                    <button
                      type="button"
                      className="inline-flex h-7 max-w-64 items-center gap-1.5 rounded-lg border border-line bg-surface px-2 text-xs/4 font-medium text-label hover:bg-surface-secondary disabled:opacity-60"
                      disabled={openingFileUuid === file.uuid}
                      onClick={() => onOpenFile(file.uuid, name)}
                    >
                      <IconFileAttachment01
                        className="size-3.5 shrink-0 text-label-secondary"
                        aria-hidden="true"
                      />
                      <span className="truncate">{name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}

      {vehicle && workOrder ? (
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm/5 font-medium text-label-secondary">
          Work order
          <EntityLink href={workOrderPageHref(workOrder.uuid)}>
            {workOrder.work_order_number || "Open"}
          </EntityLink>
          {workOrder.status ? (
            <OutlineStatusBadge
              label={titleCase(workOrder.status)}
              className={CLOSE_OUT_TONE_PILL_CLASS[workOrderStatusTone(workOrder.status)]}
            />
          ) : null}
          {workOrder.completed_at ? (
            <span className="text-label-tertiary">
              · completed {formatDate(workOrder.completed_at)}
            </span>
          ) : null}
        </p>
      ) : null}

      {vehicle && issues.length > 0 ? (
        <ul className="flex flex-col gap-1.5" aria-label="Linked defects">
          {issues.map((issue) => {
            const reported = [
              issue.reported_by ? `by ${issue.reported_by}` : null,
              issue.reported_at ? `on ${formatDate(issue.reported_at)}` : null,
            ]
              .filter(Boolean)
              .join(" ");
            const resolved = issue.status === "resolved" || issue.status === "closed";
            return (
              <li
                key={issue.issue_uuid}
                className="flex flex-col gap-0.5 rounded-xl border border-line px-3 py-2"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p className="text-sm/5 font-semibold text-label">{issue.title || "Defect"}</p>
                  <span className="text-xs/4 font-medium text-label-tertiary">
                    {DEFECT_SOURCE_LABEL[issue.source] ?? titleCase(issue.source)}
                  </span>
                  <OutlineStatusBadge
                    label={titleCase(issue.status)}
                    className={cn("ml-auto", CLOSE_OUT_TONE_PILL_CLASS[resolved ? "ok" : "muted"])}
                  />
                </div>
                {reported ? (
                  <p className="text-xs/4 font-medium text-label-tertiary">Reported {reported}</p>
                ) : null}
                {issue.note ? (
                  <p className="text-sm/5 font-medium text-label-secondary">{issue.note}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}
