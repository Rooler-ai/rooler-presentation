"use client";

import { useMemo, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { DataGridTable, RowActionButtons } from "@/shared/ui/data-grid-table";
import { BulkActionButton } from "@/shared/ui/table-toolbar";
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
import type { AppAccountingBillsResponsesBillsBillLineItemRead as BillLineItemRead } from "@/shared/api/generated/models";

import {
  useBillLineItemsQuery,
  useCreateBillLineItemMutation,
  useUpdateBillLineItemMutation,
  useDeleteBillLineItemMutation,
} from "../../hooks/use-bill-line-items";
import { billLineItemFormSchema, type BillLineItemFormValues } from "../../lib/form-schemas";
import { formatBillMoney, formatBillQty } from "../../lib/formatters";
import { AttachLineItemPanel } from "./attach-line-item-panel";

interface LineItemsSectionProps {
  billUuid: string;
  batchUuid: string;
  editable: boolean;
}

export function LineItemsSection({ billUuid, batchUuid, editable }: LineItemsSectionProps) {
  const [mode, setMode] = useState<"attached" | "attach">("attached");
  const { rows, isLoading } = useBillLineItemsQuery(billUuid);
  const deleteMutation = useDeleteBillLineItemMutation();
  const [editing, setEditing] = useState<BillLineItemRead | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BillLineItemRead | null>(null);
  const [bulkConfirm, setBulkConfirm] = useState<{
    items: BillLineItemRead[];
    clear: () => void;
  } | null>(null);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync({ billUuid, batchUuid, itemUuid: deleteTarget.uuid });
      showSuccessToast("Line item removed.");
      setDeleteTarget(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleBulkDelete = async () => {
    if (!bulkConfirm) return;
    try {
      for (const item of bulkConfirm.items) {
        await deleteMutation.mutateAsync({ billUuid, batchUuid, itemUuid: item.uuid });
      }
      showSuccessToast(
        `Deleted ${bulkConfirm.items.length} line item${bulkConfirm.items.length === 1 ? "" : "s"}.`,
      );
      bulkConfirm.clear();
      setBulkConfirm(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const columns = useMemo<ColumnDef<BillLineItemRead>[]>(() => {
    const base: ColumnDef<BillLineItemRead>[] = [
      {
        id: "nature",
        header: "Nature",
        accessorKey: "nature",
        cell: ({ row }) => <span className="font-medium">{row.original.nature}</span>,
        size: 220,
        minSize: 150,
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
        id: "category_tag",
        header: "Category",
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">{row.original.category_tag ?? "—"}</span>
        ),
        size: 150,
        minSize: 110,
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
      <AttachLineItemPanel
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
        <DataGridTable<BillLineItemRead, unknown>
          tableId={`bill-line-items-${billUuid}`}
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
                  Add line item
                </Button>
              </div>
            ) : undefined
          }
          enableSelection={editable}
          renderBulkActions={
            editable
              ? (selected, _table, { clearSelection }) => (
                  <BulkActionButton
                    tone="destructive"
                    selectedCount={selected.length}
                    onClearSelection={clearSelection}
                    label={deleteMutation.isPending ? "Deleting…" : "Delete"}
                    icon={<Trash2 className="h-4 w-4" />}
                    disabled={deleteMutation.isPending}
                    onClick={() => setBulkConfirm({ items: selected, clear: clearSelection })}
                  />
                )
              : undefined
          }
          renderRowActions={
            editable
              ? (item) => (
                  <RowActionButtons
                    actions={[
                      {
                        label: "Edit",
                        icon: <Pencil className="h-4 w-4" />,
                        onSelect: () => setEditing(item),
                      },
                      {
                        label: "Delete",
                        icon: <Trash2 className="h-4 w-4" />,
                        onSelect: () => setDeleteTarget(item),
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
        <LineItemFormDialog
          billUuid={billUuid}
          batchUuid={batchUuid}
          open
          onOpenChange={setCreateOpen}
        />
      ) : null}
      {editing ? (
        <LineItemFormDialog
          billUuid={billUuid}
          batchUuid={batchUuid}
          item={editing}
          open
          onOpenChange={(open) => !open && setEditing(null)}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        contentClassName="sm:max-w-sm"
        title="Remove line item?"
        description={
          <>
            This removes <span className="font-medium text-foreground">{deleteTarget?.nature}</span>{" "}
            from the bill.
          </>
        }
        confirmLabel="Remove"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={bulkConfirm !== null}
        onOpenChange={(open) => !open && setBulkConfirm(null)}
        contentClassName="sm:max-w-sm"
        title={
          <>
            Delete {bulkConfirm?.items.length ?? 0} line item
            {bulkConfirm?.items.length === 1 ? "" : "s"}?
          </>
        }
        description="Removes the selected line items from this bill. A hand-typed row is deleted for good; one raised from a work order, claim, or inspection is only detached — it stays available to attach again from Add existing."
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
        onConfirm={handleBulkDelete}
      />
    </>
  );
}

interface LineItemFormDialogProps {
  billUuid: string;
  batchUuid: string;
  item?: BillLineItemRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function LineItemFormDialog({
  billUuid,
  batchUuid,
  item,
  open,
  onOpenChange,
}: LineItemFormDialogProps) {
  const createMutation = useCreateBillLineItemMutation();
  const updateMutation = useUpdateBillLineItemMutation();
  const isEdit = Boolean(item);

  const form = useForm<BillLineItemFormValues>({
    resolver: zodResolver(billLineItemFormSchema) as unknown as Resolver<BillLineItemFormValues>,
    defaultValues: {
      nature: item?.nature ?? "",
      amount: item?.amount ?? "",
      quantity: item?.quantity ?? "",
      category_tag: item?.category_tag ?? "",
      financial_type_uuid: item?.financial_type?.uuid ?? "",
      note: item?.note ?? "",
    },
    mode: "onSubmit",
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: BillLineItemFormValues) => {
    const data = {
      nature: values.nature,
      amount: values.amount,
      quantity: values.quantity || undefined,
      category_tag: values.category_tag || null,
      financial_type_uuid: values.financial_type_uuid || null,
      note: values.note || null,
    };
    try {
      if (isEdit && item) {
        await updateMutation.mutateAsync({ billUuid, batchUuid, itemUuid: item.uuid, data });
      } else {
        await createMutation.mutateAsync({ billUuid, batchUuid, data });
      }
      showSuccessToast(isEdit ? "Line item updated." : "Line item added.");
      onOpenChange(false);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit line item" : "Add line item"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="nature"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Nature <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g. Repair labor" />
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
                      <Input {...field} inputMode="decimal" placeholder="0.00 (− allowed)" />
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
              name="category_tag"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Optional category" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="financial_type_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Financial type</FormLabel>
                  <FormControl>
                    <EntitySelect
                      entityType="financial_type"
                      params={{ category: "pay" }}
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
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Optional note" />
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
