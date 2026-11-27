"use client";

import { useState } from "react";

import { useSopDutiesQuery, type SopDetail, type SopDuty } from "@/entities/sop";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { formatDate } from "@/shared/lib/format";
import { ReportingBoundary, showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconEdit02, IconInfoCircle, IconPlus, IconTrash01 } from "@/shared/ui/icons";
import { SortableOrderList } from "@/shared/ui/sortable-order-list";

import { useSetSopDutiesMutation } from "../../hooks";
import { sopDutiesInOrder, sopDutiesWithout, sopDutyDueText } from "../../model";
import { SopDutyDialog } from "./sop-duty-dialog";

const NOTE = "Tasks open on the scheduled day while the SOP is published.";

const dateOrDash = (value: string | null | undefined) => (value ? formatDate(value) : "—");

/** One duty: its title, then the schedule in words, the next and last task, the days, who gets it. */
function DutyText({ duty }: { duty: SopDuty }) {
  const meta = [
    duty.schedule,
    `Next: ${dateOrDash(duty.next_on)}`,
    `Last opened: ${dateOrDash(duty.last_opened_on)}`,
    sopDutyDueText(duty.due_days),
    duty.per_company ? "Per company" : "Organization",
  ].join(" · ");
  return (
    <span className="flex min-w-0 flex-col py-1">
      <span className="truncate text-sm font-medium text-label">{duty.title}</span>
      <span className="truncate text-xs text-label-secondary">{meta}</span>
    </span>
  );
}

/** Which duty the dialog is open for: a new one, or the row at `index`. */
type Editing = { index: number | null } | null;

/**
 * The Duties tab (backend handoff 25, "Recurring duties"): the work the SOP's
 * procedure says is done on a schedule. Every reader of the SOP sees the
 * list — schedule, next and last task, days to do it, per company or for the
 * organization. Its editors (not once retired) add, edit, remove and drag to
 * reorder; each change saves the whole list at once (`PUT …/duties`), so
 * there is nothing unsaved. A refused change (409 retired, 422) is said above
 * the list as sent.
 */
export function SopDutiesTab({ sop }: { sop: SopDetail }) {
  const duties = useSopDutiesQuery(sop.uuid);
  const save = useSetSopDutiesMutation();
  const editable = sop.can_edit && sop.status !== "retired";
  const [editing, setEditing] = useState<Editing>(null);
  const [listError, setListError] = useState<string | null>(null);
  // The order dropped last, shown while its save runs.
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);

  const rows = duties.data ?? [];
  const pending = save.isPending;

  const send = (next: Parameters<typeof save.mutate>[0]["duties"]) => {
    setListError(null);
    save.mutate(
      { sopUuid: sop.uuid, duties: next },
      {
        onError: (error) => {
          const status = httpStatusOf(error);
          if (status === 403 || status === 409 || status === 422) {
            setListError(getApiErrorMessage(error, "Couldn't save the duties."));
            return;
          }
          showApiErrorToast(error, "Couldn't save the duties.");
        },
        onSettled: () => setPendingOrder(null),
      },
    );
  };

  const ordered = pendingOrder
    ? pendingOrder.flatMap((uuid) => rows.filter((duty) => duty.uuid === uuid))
    : rows;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-medium text-label">Recurring duties</h2>
          <p className="flex items-start gap-1.5 text-sm text-label-secondary">
            <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {NOTE}
          </p>
        </div>
        {editable ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 shrink-0 gap-1.5 rounded-[10px] border-line px-3 shadow-none"
            disabled={pending || !duties.isSuccess}
            onClick={() => setEditing({ index: null })}
          >
            <IconPlus className="size-4" aria-hidden />
            Add duty
          </Button>
        ) : null}
      </div>

      {listError ? (
        <p role="alert" className="text-sm text-accent-red">
          {listError}
        </p>
      ) : null}

      {duties.isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
        </div>
      ) : duties.isError ? (
        <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-line p-4">
          <p className="text-sm text-label-secondary">
            {getApiErrorMessage(duties.error, "The duties could not be loaded.")}
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-[10px]"
            onClick={() => void duties.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-label-tertiary">No recurring duties yet.</p>
      ) : editable ? (
        <div className="rounded-xl border border-line p-1">
          <SortableOrderList
            ariaLabel="Duties"
            items={ordered.map((duty) => ({
              id: duty.uuid,
              label: <DutyText duty={duty} />,
              trailing: (
                <span className="flex items-center gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${duty.title}`}
                    className="size-8 text-label-secondary"
                    disabled={pending}
                    onClick={() => setEditing({ index: rows.indexOf(duty) })}
                  >
                    <IconEdit02 className="size-4" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${duty.title}`}
                    className="size-8 text-label-secondary hover:text-accent-red"
                    disabled={pending}
                    onClick={() => send(sopDutiesWithout(rows, duty.uuid))}
                  >
                    <IconTrash01 className="size-4" aria-hidden />
                  </Button>
                </span>
              ),
            }))}
            onReorder={(uuids) => {
              if (pending) return;
              setPendingOrder(uuids);
              send(sopDutiesInOrder(rows, uuids));
            }}
          />
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {rows.map((duty) => (
            <li key={duty.uuid} className="px-3 py-1.5">
              <DutyText duty={duty} />
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <ReportingBoundary name="sop-duty-dialog">
          <SopDutyDialog
            sop={sop}
            duties={rows}
            index={editing.index}
            open
            onOpenChange={(open) => {
              if (!open) setEditing(null);
            }}
          />
        </ReportingBoundary>
      ) : null}
    </div>
  );
}
