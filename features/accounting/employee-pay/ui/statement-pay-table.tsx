"use client";

import { useMemo, useState, type ReactNode } from "react";

import { isManualBasis, payTypeHasCommission } from "@/entities/employee";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import type { PayExtra } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import { IconEdit02, IconPlus, IconTrash01 } from "@/shared/ui/icons";

import { useRemoveEmployeePayExtraMutation } from "../hooks/use-employee-pay-mutations";
import {
  useEmployeePayCommissionItemsQuery,
  type EmployeePayLineRef,
} from "../hooks/use-employee-pay-query";
import { commissionUnitLabel, isLoadBasis } from "../lib/commission-items";
import { payRowsOf, type PayRow } from "../lib/pay-rows";
import { StatementPayDialog } from "./statement-pay-dialog";
import { StatementPayLineDialog } from "./statement-pay-line-dialog";
import { FooterLabel, FooterValue } from "./statement-table-parts";

const TYPED_REASON = "The commission was typed by hand. It no longer follows what is counted.";

/** The mark on a commission someone typed — as on a driver's hand-edited line. */
function TypedMark() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={`Edited: ${TYPED_REASON}`}
          className="w-fit shrink-0 cursor-help rounded-md border border-line bg-surface-secondary px-1.5 text-xs leading-5 font-medium text-label-secondary outline-none focus-visible:text-label"
        >
          Edited
        </span>
      </TooltipTrigger>
      <TooltipContent>{TYPED_REASON}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The Pay tab of a statement's page, laid out as a driver's: the fixed figures
 * the pay type has — Salary, Commission — then the extra pay lines (a bonus, a
 * reimbursement; BAC-547 Part 7), adding up to the gross in the totals row.
 * "+ Add pay line" adds one, the pencil and the bin on its row edit and remove
 * it. The fixed figures are changed with "Edit pay", with the absent days and
 * the note, which stand under the table when there is something to show.
 */
export function StatementPayTable({
  line,
  lineRef,
  canEdit,
  onOpenCommission,
  heading,
}: {
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
  /** `employee_pay:update`, the statement is not settled and its run is pending. */
  canEdit: boolean;
  /** Opens what the commission was counted from (the Trips tab). */
  onOpenCommission: () => void;
  /** The table's name at the left of its toolbar — set on the Summary tab. */
  heading?: ReactNode;
}) {
  const hasCommission = payTypeHasCommission(line.pay_type);
  const isManual = isManualBasis(line.commission_basis);
  // A load is a "trip" on this page. For any other basis the unit's word
  // ("hired driver") comes with the counted items — the request the tab that
  // lists them makes, so it is shared.
  const loads = isLoadBasis(line.commission_basis);
  const { data: commission } = useEmployeePayCommissionItemsQuery(lineRef, {
    enabled: hasCommission && !isManual && !loads,
  });
  const unitLabel = commissionUnitLabel(line.commission_basis, commission?.unit_label);
  const rows = useMemo(() => payRowsOf(line, unitLabel), [line, unitLabel]);
  const [editing, setEditing] = useState(false);
  // The pay line dialog: `pay: null` adds one, a pay line edits it.
  const [payDialog, setPayDialog] = useState<{ pay: PayExtra | null } | null>(null);
  const [deleting, setDeleting] = useState<PayExtra | null>(null);
  const removeMutation = useRemoveEmployeePayExtraMutation(lineRef);

  const gross = line.gross_pay;
  const columns = useMemo<ColumnDef<PayRow>[]>(
    () => [
      {
        id: "type",
        accessorKey: "type",
        header: "Type",
        cell: ({ row }) => <span className="font-medium">{row.original.type}</span>,
        footer: () => <FooterLabel>Total</FooterLabel>,
        size: 200,
        minSize: 140,
        enableSorting: false,
      },
      {
        id: "description",
        accessorFn: (row) => row.description ?? "",
        header: "Description",
        cell: ({ row }) => {
          const { description, counted, typed } = row.original;
          if (!description && !counted) return <span className="text-label-tertiary">—</span>;
          return (
            <span className="flex min-w-0 items-center gap-1.5 text-label-secondary">
              {description ? <span className="truncate">{description}</span> : null}
              {counted ? (
                <button
                  type="button"
                  onClick={onOpenCommission}
                  className="shrink-0 cursor-pointer font-medium text-primary hover:underline"
                >
                  {counted}
                </button>
              ) : null}
              {typed ? <TypedMark /> : null}
            </span>
          );
        },
        size: 420,
        minSize: 200,
        enableSorting: false,
      },
      {
        id: "amount",
        accessorFn: (row) => Number(row.amount),
        header: "Amount",
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">{formatMoney(row.original.amount)}</span>
        ),
        footer: () => <FooterValue>{formatMoney(gross)}</FooterValue>,
        size: 160,
        minSize: 110,
        enableSorting: false,
      },
      ...(canEdit
        ? [
            {
              id: "actions",
              header: () => <span className="sr-only">Actions</span>,
              // Only a pay line is edited or removed on its row; the fixed
              // figures go through "Edit pay".
              cell: ({ row }) => {
                const pay = row.original.pay;
                if (!pay) return null;
                return (
                  <div className="flex justify-end gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7 text-label-tertiary hover:text-label"
                      aria-label={`Edit the pay line "${pay.description}"`}
                      onClick={() => setPayDialog({ pay })}
                    >
                      <IconEdit02 className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7 text-label-tertiary hover:text-destructive"
                      aria-label={`Delete the pay line "${pay.description}"`}
                      onClick={() => setDeleting(pay)}
                    >
                      <IconTrash01 className="size-4" aria-hidden />
                    </Button>
                  </div>
                );
              },
              size: 90,
              minSize: 90,
              enableSorting: false,
              enableHiding: false,
            } satisfies ColumnDef<PayRow>,
          ]
        : []),
    ],
    [canEdit, gross, onOpenCommission],
  );

  const absentDays = Number(line.absent_days);
  const note = line.note?.trim();

  return (
    <div className="flex min-h-[140px] flex-col">
      <DataGridTable<PayRow, unknown>
        tableId="employee-statement-pay"
        columns={columns}
        data={rows}
        getRowId={(row) => row.key}
        renderToolbarLeft={heading ? () => heading : undefined}
        renderToolbarAfterSettings={
          canEdit ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 rounded-[10px]"
                onClick={() => setEditing(true)}
              >
                <IconEdit02 className="mr-1.5 size-4" aria-hidden /> Edit pay
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-9 rounded-[10px]"
                onClick={() => setPayDialog({ pay: null })}
              >
                <IconPlus className="mr-1.5 size-4" aria-hidden /> Add pay line
              </Button>
            </div>
          ) : undefined
        }
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        autoHeight
        virtualized={false}
        estimatedRowHeight={40}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
      />

      {/* Neither changes a figure, so neither is a row of the table: the absent
          days are recorded only, the note is the remark printed on the PDF. */}
      {absentDays > 0 || note ? (
        <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 px-1 text-sm">
          {absentDays > 0 ? (
            <>
              <dt className="text-label-secondary">Absent days:</dt>
              <dd className="text-label tabular-nums">{absentDays}</dd>
            </>
          ) : null}
          {note ? (
            <>
              <dt className="text-label-secondary">Note:</dt>
              <dd className="break-words whitespace-pre-wrap text-label">{note}</dd>
            </>
          ) : null}
        </dl>
      ) : null}

      {editing && canEdit ? (
        <StatementPayDialog line={line} lineRef={lineRef} onClose={() => setEditing(false)} />
      ) : null}

      {payDialog && canEdit ? (
        <StatementPayLineDialog
          lineRef={lineRef}
          pay={payDialog.pay}
          onClose={() => setPayDialog(null)}
        />
      ) : null}

      {canEdit ? (
        <ConfirmDialog
          open={deleting !== null}
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
          title="Delete this pay line?"
          description={
            <>
              This removes{" "}
              <span className="font-medium text-label">
                {deleting?.description ?? "the pay line"}
              </span>{" "}
              from the statement, and the gross and the payout go down by{" "}
              {formatMoney(deleting?.amount)}.
            </>
          }
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          isPending={removeMutation.isPending}
          onConfirm={() => {
            if (!deleting) return;
            removeMutation.mutate(deleting.uuid, {
              onSuccess: () => {
                showSuccessToast("Pay line removed.");
                setDeleting(null);
              },
              onError: (error) => showApiErrorToast(error),
            });
          }}
        />
      ) : null}
    </div>
  );
}
