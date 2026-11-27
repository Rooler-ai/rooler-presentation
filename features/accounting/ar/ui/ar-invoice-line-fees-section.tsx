"use client";

import { useCallback, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import type { ArLoadFeeRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { ConfirmDialog, DataGridTable, showErrorToast } from "@/shared/ui";
import { IconPlus } from "@/shared/ui/icons";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import {
  arLoadFeeFormSchema,
  emptyArLoadFeeFormValues,
  type ArLoadFeeFormValues,
} from "../lib/ar-load-fee-form.schema";
import {
  arLoadFeeFormValuesToCreate,
  arLoadFeeFormValuesToUpdate,
  arLoadFeeReadToFormValues,
} from "../lib/ar-load-fee-form-mappers";
import { useArLoadFeesQuery } from "../hooks/use-ar-load-fees-query";
import {
  useCreateArLoadFeeMutation,
  useDeleteArLoadFeeMutation,
  useUpdateArLoadFeeMutation,
} from "../hooks/use-ar-load-fee-mutations";
import { getArInvoiceLineFeesColumns } from "./ar-invoice-line-fees-columns";
import { ArInvoiceLineHeading } from "./ar-invoice-line-section";
import { ArLoadFeeFormDialog } from "./ar-load-fee-form-dialog";

export type ArInvoiceLineFeesSectionProps = {
  loadUuid: string;
  /** The line's own uuid — keeps its detail fresh after an edit, pending or not. */
  invoiceUuid?: string | null;
  batchUuid?: string | null;
  initialFees?: ArLoadFeeRead[];
};

export function ArInvoiceLineFeesSection({
  loadUuid,
  invoiceUuid = null,
  batchUuid = null,
  initialFees = [],
}: ArInvoiceLineFeesSectionProps) {
  const resolvedLoadUuid = loadUuid.trim();
  // Fees / payments are line-level writes on the batch — one RBAC switch here
  // locks the Add button and the row Edit / Delete controls together.
  const canUpdate = useCan(PERMISSIONS.AR_BATCH_UPDATE);
  // No filter panel here (yet): Figma's invoice-line page puts only the section
  // title and its "+ Add fee" button over the table. Bring back `useQueryConfig`
  // + `QueryFilterButton/Panel` when the design asks for it.
  const feesQuery = useArLoadFeesQuery(resolvedLoadUuid, { limit: 100 });
  const createMutation = useCreateArLoadFeeMutation();
  const updateMutation = useUpdateArLoadFeeMutation();
  const deleteMutation = useDeleteArLoadFeeMutation();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingFee, setEditingFee] = useState<ArLoadFeeRead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ArLoadFeeRead | null>(null);

  const createForm = useForm<ArLoadFeeFormValues>({
    resolver: zodResolver(arLoadFeeFormSchema),
    defaultValues: emptyArLoadFeeFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const editForm = useForm<ArLoadFeeFormValues>({
    resolver: zodResolver(arLoadFeeFormSchema),
    defaultValues: emptyArLoadFeeFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const fees = feesQuery.data?.items ?? initialFees;
  const isBusy = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;
  const isTableLoading = feesQuery.isLoading && fees.length === 0 && initialFees.length === 0;

  const cancelCreate = () => {
    setIsCreateOpen(false);
    createForm.reset(emptyArLoadFeeFormValues());
  };

  const cancelEdit = () => {
    setEditingFee(null);
    editForm.reset(emptyArLoadFeeFormValues());
  };

  const handleStartCreate = () => {
    cancelEdit();
    createForm.reset(emptyArLoadFeeFormValues());
    setIsCreateOpen(true);
  };

  const handleStartEdit = useCallback(
    (fee: ArLoadFeeRead) => {
      setIsCreateOpen(false);
      createForm.reset(emptyArLoadFeeFormValues());
      setEditingFee(fee);
      editForm.reset(arLoadFeeReadToFormValues(fee));
    },
    [createForm, editForm],
  );

  const handleStartDelete = useCallback((fee: ArLoadFeeRead) => {
    setDeleteTarget(fee);
  }, []);

  const columns = useMemo(
    () =>
      getArInvoiceLineFeesColumns({
        isBusy,
        onEdit: handleStartEdit,
        onDelete: handleStartDelete,
      }).filter((column) => canUpdate || column.id !== "actions"),
    [handleStartDelete, handleStartEdit, isBusy, canUpdate],
  );

  const handleCreateSubmit = createForm.handleSubmit(async (values) => {
    if (!resolvedLoadUuid) {
      showErrorToast("Load is required to add a fee.");
      return;
    }
    try {
      await createMutation.mutateAsync({
        loadUuid: resolvedLoadUuid,
        invoiceUuid,
        batchUuid,
        data: arLoadFeeFormValuesToCreate(values),
      });
      toast.success("Fee added.");
      cancelCreate();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  });

  const handleEditSubmit = editForm.handleSubmit(async (values) => {
    if (!editingFee) return;
    try {
      await updateMutation.mutateAsync({
        loadUuid: resolvedLoadUuid,
        feeUuid: editingFee.uuid,
        invoiceUuid,
        batchUuid,
        data: arLoadFeeFormValuesToUpdate(values),
      });
      toast.success("Fee updated.");
      cancelEdit();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  });

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync({
        loadUuid: resolvedLoadUuid,
        feeUuid: deleteTarget.uuid,
        invoiceUuid,
        batchUuid,
      });
      toast.success("Fee removed.");
      setDeleteTarget(null);
      if (editingFee?.uuid === deleteTarget.uuid) {
        cancelEdit();
      }
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const tableId = resolvedLoadUuid
    ? `ar-invoice-line-fees-${resolvedLoadUuid}`
    : "ar-invoice-line-fees";

  return (
    <div>
      <div className="flex max-h-[min(360px,50vh)] min-h-[140px] flex-col">
        <DataGridTable
          tableId={tableId}
          columns={columns}
          data={fees}
          getRowId={(row) => row.uuid}
          isLoading={isTableLoading}
          compactLayout
          virtualized={false}
          estimatedRowHeight={40}
          enableUserColumnPinLeft={false}
          enableUserColumnPinRight={false}
          renderToolbarLeft={() => <ArInvoiceLineHeading>Fees</ArInvoiceLineHeading>}
          renderToolbarEnd={
            canUpdate ? (
              // Figma 2819:48794 — a white 36px pill with the blue label, not the
              // filled primary button the drawer used.
              <Button
                type="button"
                variant="outline"
                className="h-9 shrink-0 px-4 text-sm font-medium text-primary"
                disabled={isBusy || !resolvedLoadUuid}
                onClick={handleStartCreate}
              >
                <IconPlus className="size-4" aria-hidden="true" />
                Add fee
              </Button>
            ) : undefined
          }
        />
      </div>

      <ArLoadFeeFormDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        title="Add fee"
        description="Enter fee name, amount, and whether it appears on the invoice."
        form={createForm}
        isSaving={createMutation.isPending}
        submitLabel="Add fee"
        savingLabel="Adding…"
        onSubmit={handleCreateSubmit}
        onCancel={cancelCreate}
      />

      <ArLoadFeeFormDialog
        open={editingFee !== null}
        onOpenChange={(open) => {
          if (!open) cancelEdit();
        }}
        title="Edit fee"
        description="Update fee details for this invoice line."
        form={editForm}
        isSaving={updateMutation.isPending}
        submitLabel="Save"
        savingLabel="Saving…"
        onSubmit={handleEditSubmit}
        onCancel={cancelEdit}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete fee?"
        description={
          <>
            This removes <span className="font-medium text-foreground">{deleteTarget?.name}</span>{" "}
            from this invoice line. This action cannot be undone.
          </>
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
