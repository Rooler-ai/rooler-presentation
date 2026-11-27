"use client";

import { useMemo, useState } from "react";
import { RowActionButtons, type ColumnDef } from "@/shared/ui/data-grid-table";
import { Pencil, Trash2 } from "lucide-react";

import type { CompensationRead } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";
import { ConfirmDialog, DataGridTable, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { DetailPageSection } from "@/shared/ui/detail";
import { Button } from "@/shared/ui/components/button";
import { IconLock01, IconPlus } from "@/shared/ui/icons";

import {
  useCompensationPermissions,
  useCompensationsQuery,
  useDeleteCompensationMutation,
} from "../hooks";
import { formatCompensationEnumLabel } from "../lib/format";
import type { CompensationSource } from "../model/types";
import {
  CompensationFormDialog,
  type CompensationDefaultDriver,
  type CompensationFormMode,
} from "./compensation-form-dialog";

const dash = (v: string | null | undefined) => (v && v.trim() !== "" ? v : "—");

type FormState = { open: boolean; mode: CompensationFormMode; row: CompensationRead | null };

/**
 * "Compensation" section of a source record's detail page: driver/vendor
 * charge or payment plans raised from it. Shared identically across work
 * orders and inspections — same table, same dialog, same `DetailPageSection`
 * chrome (Figma 2210:179335).
 *
 * `lockedCompensationUuids`: rows whose money something else owns (a pay
 * decision wrote it — handoff 12 §7) show no Edit / Delete; the backend would
 * refuse them with a 409 that names the fix. A refusal that still happens is
 * toasted with the backend's sentence.
 *
 * `defaultDriver`: the source record's driver, preset on "Create
 * Compensation" so the usual charge (the ticket's fine to its driver) is a
 * type and an amount away; still changeable.
 *
 * RBAC (`COMPENSATION_PERMISSIONS`, per source): nothing renders without the
 * read right; Create, Edit and Delete each show only with their own right.
 */
export function CompensationsSection({
  source,
  sourceUuid,
  className,
  lockedCompensationUuids,
  defaultDriver,
}: {
  source: CompensationSource;
  sourceUuid: string;
  className?: string;
  lockedCompensationUuids?: ReadonlySet<string>;
  /** The driver a new compensation starts on (the source record's, with its name). */
  defaultDriver?: CompensationDefaultDriver | null;
}) {
  const can = useCompensationPermissions(source);
  const { data: rows = [], isLoading } = useCompensationsQuery(
    source,
    can.canRead ? sourceUuid : null,
  );
  const deleteMutation = useDeleteCompensationMutation(source, sourceUuid);

  const [form, setForm] = useState<FormState>({ open: false, mode: "create", row: null });
  const [deleteTarget, setDeleteTarget] = useState<CompensationRead | null>(null);

  const columns = useMemo<ColumnDef<CompensationRead>[]>(
    () => [
      {
        id: "party",
        header: () => <span>Party</span>,
        cell: ({ row }) => {
          const c = row.original;
          const name = c.driver?.full_name ?? c.vendor?.name;
          return (
            <span className="font-medium">
              {dash(name)}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                {c.vendor ? "(Vendor)" : "(Driver)"}
              </span>
            </span>
          );
        },
        size: 200,
        minSize: 160,
      },
      {
        id: "financial_type",
        header: () => <span>Type</span>,
        cell: ({ row }) => <span>{dash(row.original.financial_type?.name)}</span>,
        size: 150,
        minSize: 130,
      },
      {
        id: "direction",
        accessorKey: "direction",
        header: () => <span>Direction</span>,
        cell: ({ row }) => (
          <span>
            {formatCompensationEnumLabel(row.original.direction)}
            {/* A plan spans several settlements — worth flagging next to the direction. */}
            {row.original.mode === "installments" ? " · Installments" : ""}
          </span>
        ),
        size: 125,
        minSize: 110,
      },
      {
        id: "status",
        accessorKey: "status",
        header: () => <span>Status</span>,
        cell: ({ row }) => <span>{formatCompensationEnumLabel(row.original.status)}</span>,
        size: 110,
        minSize: 100,
      },
      {
        id: "amount",
        accessorKey: "amount",
        header: () => <span className="block text-right">Amount</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatMoney(row.original.amount)}</span>
        ),
        size: 110,
        minSize: 100,
      },
      {
        id: "description",
        accessorKey: "description",
        header: () => <span>Description</span>,
        cell: ({ row }) => (
          <span className="text-muted-foreground">{dash(row.original.description)}</span>
        ),
        // Takes the leftover width, so the actions column stays in view without a horizontal scroll.
        size: 160,
        minSize: 160,
        meta: { grow: true },
      },
    ],
    [],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Compensation deleted.");
      setDeleteTarget(null);
    } catch (err: unknown) {
      // A 409 (e.g. money a pay decision wrote) names its fix: shown as sent.
      showApiErrorToast(err, "Couldn't delete the compensation.");
    }
  };

  if (!can.canRead) return null;

  // Edit / Delete sit on the row's right edge (the grid's overlay), not in a
  // column of their own that an empty table would show blank. A row a pay
  // decision wrote shows the lock instead; without either right, nothing.
  const rowActions =
    can.canUpdate || can.canDelete
      ? (row: CompensationRead) =>
          lockedCompensationUuids?.has(row.uuid) ? (
            <span
              className="flex size-8 items-center justify-center text-label-tertiary"
              title="Approved as a pay decision. Reopen or reverse the decision to change it."
            >
              <IconLock01 className="size-4" aria-label="Approved as a pay decision" />
            </span>
          ) : (
            <RowActionButtons
              actions={[
                ...(can.canUpdate
                  ? [
                      {
                        label: "Edit",
                        icon: <Pencil className="size-4" />,
                        onSelect: () => setForm({ open: true, mode: "edit", row }),
                        disabled: deleteMutation.isPending,
                      },
                    ]
                  : []),
                ...(can.canDelete
                  ? [
                      {
                        label: "Delete",
                        icon: <Trash2 className="size-4" />,
                        onSelect: () => setDeleteTarget(row),
                        destructive: true,
                        disabled: deleteMutation.isPending,
                      },
                    ]
                  : []),
              ]}
            />
          )
      : undefined;

  return (
    <DetailPageSection
      title="Compensation"
      className={className}
      action={
        can.canCreate ? (
          <Button
            variant="outline"
            className="h-9 rounded-[10px] px-4 text-primary"
            onClick={() => setForm({ open: true, mode: "create", row: null })}
          >
            <IconPlus className="size-4" aria-hidden="true" />
            Create Compensation
          </Button>
        ) : undefined
      }
    >
      <DataGridTable
        tableId={`compensations-${source}-${sourceUuid}`}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        renderToolbar={() => null}
        compactLayout
        autoHeight
        virtualized={false}
        estimatedRowHeight={40}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
        emptyState="No compensations yet."
        renderRowActions={rowActions}
      />

      <CompensationFormDialog
        open={form.open}
        onOpenChange={(open) => setForm((prev) => ({ ...prev, open }))}
        mode={form.mode}
        source={source}
        sourceUuid={sourceUuid}
        compensation={form.row}
        defaultDriver={defaultDriver}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Are you sure you want to delete this compensation?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </DetailPageSection>
  );
}
