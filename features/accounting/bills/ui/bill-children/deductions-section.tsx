"use client";

import { useMemo, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { DataGridTable, RowActionButtons } from "@/shared/ui/data-grid-table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { ConfirmDialog, EntitySelect, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import type { AppAccountingBillsResponsesBillsBillDeductionRead as BillDeductionRead } from "@/shared/api/generated/models";

import {
  useBillDeductionsQuery,
  useCreateBillDeductionMutation,
  useUpdateBillDeductionMutation,
  useDeleteBillDeductionMutation,
} from "../../hooks/use-bill-deductions";
import { billDeductionFormSchema, type BillDeductionFormValues } from "../../lib/form-schemas";
import { formatBillMoney, formatBillQty } from "../../lib/formatters";
import { AttachDeductionPanel } from "./attach-deduction-panel";

interface DeductionsSectionProps {
  billUuid: string;
  batchUuid: string;
  editable: boolean;
}

export function DeductionsSection({ billUuid, batchUuid, editable }: DeductionsSectionProps) {
  const [mode, setMode] = useState<"attached" | "attach">("attached");
  const { rows, isLoading } = useBillDeductionsQuery(billUuid);
  const deleteMutation = useDeleteBillDeductionMutation();
  const [editing, setEditing] = useState<BillDeductionRead | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BillDeductionRead | null>(null);
  const [bulkTargets, setBulkTargets] = useState<BillDeductionRead[] | null>(null);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync({ billUuid, batchUuid, dedUuid: deleteTarget.uuid });
      showSuccessToast("Deduction removed.");
      setDeleteTarget(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleBulkDelete = async () => {
    if (!bulkTargets) return;
    try {
      for (const ded of bulkTargets) {
        await deleteMutation.mutateAsync({ billUuid, batchUuid, dedUuid: ded.uuid });
      }
      showSuccessToast(
        `Deleted ${bulkTargets.length} deduction${bulkTargets.length === 1 ? "" : "s"}.`,
      );
      setBulkTargets(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const columns = useMemo<ColumnDef<BillDeductionRead>[]>(() => {
    const base: ColumnDef<BillDeductionRead>[] = [
      {
        id: "deduction_type",
        header: "Type",
        accessorKey: "deduction_type",
        cell: ({ row }) => <span className="font-medium">{row.original.deduction_type}</span>,
        size: 200,
        minSize: 140,
      },
      {
        id: "amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="tabular-nums">{formatBillMoney(row.original.amount)}</span>
        ),
        size: 120,
        minSize: 100,
      },
      {
        id: "quantity",
        header: "Qty",
        cell: ({ row }) => (
          <span className="tabular-nums">{formatBillQty(row.original.quantity)}</span>
        ),
        size: 90,
        minSize: 70,
      },
      {
        id: "total_amount",
        header: "Total",
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {formatBillMoney(row.original.total_amount)}
          </span>
        ),
        size: 120,
        minSize: 100,
      },
      {
        id: "description",
        header: "Description",
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">{row.original.description ?? "—"}</span>
        ),
        size: 200,
        minSize: 140,
      },
      {
        id: "financial_type",
        header: "Financial type",
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">
            {row.original.financial_type?.name ?? "—"}
          </span>
        ),
        size: 160,
        minSize: 120,
        enableSorting: false,
      },
    ];
    return base;
  }, []);

  if (editable && mode === "attach") {
    return (
      <AttachDeductionPanel
        billUuid={billUuid}
        batchUuid={batchUuid}
        onAttached={() => setMode("attached")}
        onBack={() => setMode("attached")}
      />
    );
  }

  return (
    <>
      <div className="flex h-full min-h-0 flex-1 flex-col">
        <DataGridTable<BillDeductionRead, unknown>
          tableId={`bill-deductions-${billUuid}`}
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          isLoading={isLoading}
          toolbarVariant="bar"
          renderToolbarAfterSettings={
            editable ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-[10px] px-4 shadow-none"
                  onClick={() => setMode("attach")}
                >
                  Add existing
                </Button>
                <Button
                  className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                  onClick={() => setCreateOpen(true)}
                >
                  <Plus className="mr-1.5 size-4" />
                  Add deduction
                </Button>
              </div>
            ) : undefined
          }
          enableSelection={editable}
          bulkActions={
            editable
              ? (selected) => [
                  {
                    key: "delete",
                    label: "Delete",
                    icon: <Trash2 className="h-4 w-4" />,
                    onClick: () => setBulkTargets(selected),
                  },
                ]
              : undefined
          }
          renderRowActions={
            editable
              ? (ded) => (
                  <RowActionButtons
                    actions={[
                      {
                        label: "Edit",
                        icon: <Pencil className="h-4 w-4" />,
                        onSelect: () => setEditing(ded),
                      },
                      {
                        label: "Delete",
                        icon: <Trash2 className="h-4 w-4" />,
                        onSelect: () => setDeleteTarget(ded),
                        destructive: true,
                      },
                    ]}
                  />
                )
              : undefined
          }
          compactLayout
          flushToolbar
          virtualized={false}
          estimatedRowHeight={40}
          enableUserColumnPinLeft={false}
        />
      </div>

      {createOpen ? (
        <DeductionFormDialog
          billUuid={billUuid}
          batchUuid={batchUuid}
          open
          onOpenChange={setCreateOpen}
        />
      ) : null}
      {editing ? (
        <DeductionFormDialog
          billUuid={billUuid}
          batchUuid={batchUuid}
          deduction={editing}
          open
          onOpenChange={(open) => !open && setEditing(null)}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        contentClassName="sm:max-w-sm"
        title="Remove deduction?"
        description={
          <>
            This removes{" "}
            <span className="font-medium text-foreground">{deleteTarget?.deduction_type}</span> from
            the bill.
          </>
        }
        confirmLabel="Remove"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={bulkTargets !== null}
        onOpenChange={(open) => !open && setBulkTargets(null)}
        contentClassName="sm:max-w-sm"
        title={
          <>
            Delete {bulkTargets?.length ?? 0} deduction
            {bulkTargets?.length === 1 ? "" : "s"}?
          </>
        }
        description="Removes the selected deductions from this bill. A hand-typed row is deleted for good; one raised from a work order, claim, or inspection is only detached — it stays available to attach again from Add existing."
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
        onConfirm={handleBulkDelete}
      />
    </>
  );
}

interface DeductionFormDialogProps {
  billUuid: string;
  batchUuid: string;
  deduction?: BillDeductionRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function DeductionFormDialog({
  billUuid,
  batchUuid,
  deduction,
  open,
  onOpenChange,
}: DeductionFormDialogProps) {
  const createMutation = useCreateBillDeductionMutation();
  const updateMutation = useUpdateBillDeductionMutation();
  const isEdit = Boolean(deduction);

  const form = useForm<BillDeductionFormValues>({
    resolver: zodResolver(billDeductionFormSchema) as unknown as Resolver<BillDeductionFormValues>,
    defaultValues: {
      deduction_type: deduction?.deduction_type ?? "",
      amount: deduction?.amount ?? "",
      quantity: deduction?.quantity ?? "",
      financial_type_uuid: deduction?.financial_type?.uuid ?? "",
      description: deduction?.description ?? "",
    },
    mode: "onSubmit",
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: BillDeductionFormValues) => {
    const data = {
      deduction_type: values.deduction_type,
      amount: values.amount,
      quantity: values.quantity || undefined,
      financial_type_uuid: values.financial_type_uuid || null,
      description: values.description || null,
    };
    try {
      if (isEdit && deduction) {
        await updateMutation.mutateAsync({ billUuid, batchUuid, dedUuid: deduction.uuid, data });
      } else {
        await createMutation.mutateAsync({ billUuid, batchUuid, data });
      }
      showSuccessToast(isEdit ? "Deduction updated." : "Deduction added.");
      onOpenChange(false);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit deduction" : "Add deduction"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="deduction_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Type <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g. Escrow" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Amount <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="decimal" placeholder="0.00" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="decimal" placeholder="1" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="financial_type_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Financial type</FormLabel>
                  <FormControl>
                    <EntitySelect
                      entityType="financial_type"
                      params={{ category: "deduction" }}
                      value={field.value || null}
                      onChange={(uuid) => field.onChange(uuid ?? "")}
                      placeholder="Optional catalogue type"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Optional description" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {isEdit ? "Save" : "Add"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
