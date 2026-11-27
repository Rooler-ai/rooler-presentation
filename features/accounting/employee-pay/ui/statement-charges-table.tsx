"use client";

import { useMemo, useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

import type { EmployeePayLine } from "@/shared/api/generated/models";
import { formatMoney, formatServerDate } from "@/shared/lib/format";
import {
  ConfirmDialog,
  ProgressCell,
  TruncatedText,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import { IconEdit02, IconPlus, IconTrash01 } from "@/shared/ui/icons";

import { useRemoveEmployeePayChargeMutation } from "../hooks/use-employee-pay-mutations";
import type { EmployeePayLineRef } from "../hooks/use-employee-pay-query";
import { chargesOfKind, sumCharges, type PayChargeKind } from "../lib/charges";
import { StatementChargeDialog } from "./statement-charge-dialog";
import { FooterLabel, FooterValue } from "./statement-table-parts";

type Charge = NonNullable<EmployeePayLine["charges"]>[number];

const plural = (count: number, one: string, many: string) =>
  count === 1 ? one : `${count} ${many}`;

const blank = <span className="text-label-tertiary">—</span>;

/**
 * What each tab can do, as the same tab of a driver's statement does it.
 *
 * - Charges: "Add charge" in the toolbar, a pencil and a bin on each row.
 * - Recurring: nothing is added; rows are picked and taken off this run. The
 *   recurring charge itself goes on and is managed in Accounting.
 * - Balances: "Add installment"; rows are picked and excluded from this run —
 *   the month's installment is skipped and the amount stays on the balance.
 */
const KIND_ACTIONS: Record<
  PayChargeKind,
  {
    add: "Add charge" | "Add installment" | null;
    bulk: { label: string; done: (count: number) => string } | null;
  }
> = {
  one_time: { add: "Add charge", bulk: null },
  recurring: {
    add: null,
    bulk: {
      label: "Remove from this run",
      done: (count) =>
        plural(count, "Charge removed from this run.", "charges removed from this run."),
    },
  },
  balance: {
    add: "Add installment",
    bulk: {
      label: "Exclude from this run",
      done: (count) => plural(count, "Installment excluded.", "installments excluded."),
    },
  },
};

/** The dialog the table has open: adding, or editing one charge. */
type OpenDialog = { charge: Charge | null } | null;

/**
 * One kind of a statement's charges as a table — the Charges, Recurring and
 * Balances tabs of the statement's page, built like the same tabs of a
 * driver's statement: the grid, the add button in its toolbar, a totals row.
 *
 * The rows are the line's own `charges` (there is no list endpoint), so the
 * total is their sum: `charge_total` counts every kind. Each charge says what
 * it came from (BAC-547): a balance installment carries its balance and its
 * place in the schedule — the driver's Balance / Progress / Remaining / Paid
 * columns — and a typed charge who added it and when.
 */
export function StatementChargesTable({
  line,
  lineRef,
  canEdit,
  kind,
  heading,
}: {
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
  /** `employee_pay:update`, the statement is not settled and its run is pending. */
  canEdit: boolean;
  kind: PayChargeKind;
  /** The table's name at the left of its toolbar — set on the Summary tab. */
  heading?: ReactNode;
}) {
  const actions = KIND_ACTIONS[kind];
  const rows = useMemo(() => chargesOfKind(line.charges, kind), [line.charges, kind]);
  const total = useMemo(() => sumCharges(rows), [rows]);

  const removeMutation = useRemoveEmployeePayChargeMutation(lineRef);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [deleting, setDeleting] = useState<Charge | null>(null);

  const removeSelected = async (selected: Charge[], clearSelection: () => void) => {
    if (!actions.bulk) return;
    try {
      // One after another: each answer is the statement as it now stands.
      for (const charge of selected) {
        await removeMutation.mutateAsync(charge.uuid);
      }
      showSuccessToast(actions.bulk.done(selected.length));
      clearSelection();
    } catch (error) {
      showApiErrorToast(error);
    }
  };

  // Only a typed charge is edited and deleted row by row; the other two kinds
  // leave a run through the selection, as on a driver's statement.
  const withRowActions = canEdit && kind === "one_time";
  const columns = useMemo<ColumnDef<Charge>[]>(() => {
    const totalLabel = () => <FooterLabel>Total</FooterLabel>;

    const description: ColumnDef<Charge> = {
      id: "description",
      accessorKey: "reason",
      header: "Description",
      cell: ({ row }) => (
        <TruncatedText className="font-medium">{row.original.reason}</TruncatedText>
      ),
      footer: totalLabel,
      size: 420,
      minSize: 200,
    };

    const amount: ColumnDef<Charge> = {
      id: "amount",
      // A number, so the column sorts by size, not by its digits.
      accessorFn: (row) => Number(row.amount),
      header: "Amount",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{formatMoney(row.original.amount)}</span>
      ),
      footer: () => <FooterValue>{formatMoney(total)}</FooterValue>,
      size: 160,
      minSize: 110,
    };

    if (kind === "balance") {
      return [
        {
          id: "balance",
          accessorFn: (row) => row.balance?.description ?? row.reason,
          // A driver's statement names this column "Account".
          header: "Account",
          // The balance this installment pays; before the backend names it
          // (an older line), the charge's own reason stands in.
          cell: ({ row }) => (
            <TruncatedText className="font-medium">
              {row.original.balance?.description ?? row.original.reason}
            </TruncatedText>
          ),
          footer: totalLabel,
          size: 220,
          minSize: 150,
        },
        {
          id: "description",
          accessorKey: "reason",
          header: "Description",
          // The reason usually repeats the balance's name; then there is nothing to add.
          cell: ({ row }) => {
            const { reason, balance } = row.original;
            return balance && reason.trim() !== balance.description.trim() ? (
              <TruncatedText className="text-label-secondary">{reason}</TruncatedText>
            ) : (
              blank
            );
          },
          size: 220,
          minSize: 150,
        },
        {
          id: "progress",
          header: "Progress",
          // This installment's place in the balance's schedule, recomputed by
          // the backend as the schedule stands ("3 of 5").
          cell: ({ row }) => {
            const installment = row.original.installment;
            if (!installment) return blank;
            return (
              // `w-full` here and `flex-1` on the cell: the bar is `flex-1`
              // inside `ProgressCell`, so a cell left to shrink loses it.
              <div className="flex w-full min-w-0 items-center gap-2">
                <ProgressCell
                  size="md"
                  done={installment.installment_number}
                  total={installment.total_installments}
                  className="min-w-0 flex-1"
                />
                {installment.is_last ? (
                  <span className="shrink-0 text-xs text-label-tertiary">final</span>
                ) : null}
              </div>
            );
          },
          size: 220,
          minSize: 170,
          enableSorting: false,
        },
        {
          id: "remaining",
          accessorFn: (row) => (row.balance ? Number(row.balance.remaining) : null),
          header: "Remaining",
          // What the balance still owes now; it moves when a statement is settled.
          cell: ({ row }) =>
            row.original.balance ? (
              <span className="text-label-secondary tabular-nums">
                {formatMoney(row.original.balance.remaining)}
              </span>
            ) : (
              blank
            ),
          size: 140,
          minSize: 110,
        },
        {
          id: "paid",
          header: "Paid",
          // The day it came off the balance: the statement's settle day.
          cell: ({ row }) => {
            const installment = row.original.installment;
            if (!installment) return blank;
            return (
              <span className="text-sm text-label-secondary">
                {installment.realized_at ? formatServerDate(installment.realized_at) : "Not yet"}
              </span>
            );
          },
          size: 130,
          minSize: 110,
          enableSorting: false,
        },
        amount,
      ];
    }

    if (kind === "recurring") {
      // As a driver's Recurring: what the charge is (its recurring charge), the
      // line's own detail when it says more, the amount.
      return [
        {
          id: "type",
          accessorFn: (row) => row.recurring_charge?.description ?? row.reason,
          header: "Type",
          cell: ({ row }) => (
            <TruncatedText className="font-medium">
              {row.original.recurring_charge?.description ?? row.original.reason}
            </TruncatedText>
          ),
          footer: totalLabel,
          size: 220,
          minSize: 150,
        },
        {
          id: "description",
          accessorKey: "reason",
          header: "Description",
          cell: ({ row }) => {
            const { reason, recurring_charge: template } = row.original;
            return template && reason.trim() !== template.description.trim() ? (
              <TruncatedText className="text-label-secondary">{reason}</TruncatedText>
            ) : (
              blank
            );
          },
          size: 280,
          minSize: 160,
        },
        amount,
      ];
    }

    const list: ColumnDef<Charge>[] = [
      description,
      {
        id: "added_by",
        accessorFn: (row) => row.created_by?.full_name ?? "",
        header: "Added by",
        cell: ({ row }) =>
          row.original.created_by?.full_name ? (
            <TruncatedText className="text-label-secondary">
              {row.original.created_by.full_name}
            </TruncatedText>
          ) : (
            blank
          ),
        size: 200,
        minSize: 140,
      },
      {
        id: "added",
        accessorFn: (row) => row.created_at ?? "",
        header: "Added",
        cell: ({ row }) =>
          row.original.created_at ? (
            <span className="text-sm text-label-secondary">
              {formatServerDate(row.original.created_at)}
            </span>
          ) : (
            blank
          ),
        size: 140,
        minSize: 110,
      },
      amount,
    ];
    if (withRowActions) {
      list.push({
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-7 text-label-tertiary hover:text-label"
              aria-label={`Edit the charge "${row.original.reason}"`}
              onClick={() => setDialog({ charge: row.original })}
            >
              <IconEdit02 className="size-4" aria-hidden />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-7 text-label-tertiary hover:text-destructive"
              aria-label={`Delete the charge "${row.original.reason}"`}
              onClick={() => setDeleting(row.original)}
            >
              <IconTrash01 className="size-4" aria-hidden />
            </Button>
          </div>
        ),
        size: 90,
        minSize: 90,
        enableSorting: false,
        enableHiding: false,
      });
    }
    return list;
  }, [kind, total, withRowActions]);

  const bulk = actions.bulk;

  return (
    // Laid out as the same tab of a driver's statement: Charges under the tabs
    // with a flush toolbar, Recurring and Balances 16px lower.
    <div className={cn("flex min-h-[140px] flex-col", kind !== "one_time" && "mt-4")}>
      <DataGridTable<Charge, unknown>
        tableId={`employee-statement-charges-${kind}`}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        renderToolbarLeft={heading ? () => heading : undefined}
        enableSelection={canEdit && bulk !== null}
        renderBulkActions={
          bulk
            ? (selected, _table, { clearSelection }) => (
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  disabled={removeMutation.isPending}
                  onClick={() => void removeSelected(selected, clearSelection)}
                >
                  {removeMutation.isPending ? (
                    <Spinner className="mr-1.5 size-4" aria-hidden />
                  ) : null}
                  {bulk.label} ({selected.length})
                </Button>
              )
            : undefined
        }
        renderToolbarAfterSettings={
          canEdit && actions.add === "Add charge" ? (
            <Button
              size="sm"
              className="h-9 rounded-[10px]"
              onClick={() => setDialog({ charge: null })}
            >
              <IconPlus className="mr-1.5 size-4" aria-hidden /> Add charge
            </Button>
          ) : canEdit && actions.add === "Add installment" ? (
            <Button
              type="button"
              variant="outline"
              className="h-9"
              onClick={() => setDialog({ charge: null })}
            >
              <IconPlus className="mr-1.5 size-4" aria-hidden />
              Add installment
            </Button>
          ) : undefined
        }
        toolbarVariant="bar"
        compactLayout
        flushToolbar={kind === "one_time"}
        autoHeight
        virtualized={false}
        estimatedRowHeight={40}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
      />

      {dialog && canEdit && kind !== "recurring" ? (
        <StatementChargeDialog
          line={line}
          lineRef={lineRef}
          kind={kind}
          charge={dialog.charge}
          onClose={() => setDialog(null)}
        />
      ) : null}

      {withRowActions ? (
        <ConfirmDialog
          open={deleting !== null}
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
          title="Delete this charge?"
          description={
            <>
              This removes{" "}
              <span className="font-medium text-label">{deleting?.reason ?? "the charge"}</span>{" "}
              from the statement, and its amount goes back into the net.
            </>
          }
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          isPending={removeMutation.isPending}
          onConfirm={() => {
            if (!deleting) return;
            removeMutation.mutate(deleting.uuid, {
              onSuccess: () => {
                showSuccessToast("Charge removed.");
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
