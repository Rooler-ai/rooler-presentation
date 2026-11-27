"use client";

import { useCallback, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import {
  AccountingSyncDialog,
  AccountingSyncFailureNotice,
  accountingSystemName,
  isInAccountingBooks,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { Button } from "@/shared/ui/components/button";
import type { ArLoadPaymentRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { ConfirmDialog, DataGridTable, showErrorToast } from "@/shared/ui";
import { IconPlus } from "@/shared/ui/icons";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import {
  arLoadPaymentFormSchema,
  emptyArLoadPaymentFormValues,
  type ArLoadPaymentFormValues,
} from "../lib/ar-load-payment-form.schema";
import {
  arLoadPaymentFormValuesToCreate,
  arLoadPaymentFormValuesToUpdate,
  arLoadPaymentReadToFormValues,
} from "../lib/ar-load-payment-form-mappers";
import { formatArDate, formatArMoney } from "../lib/formatters";
import { getRemainingPaidAmountInputFromAmounts } from "../lib/get-load-remaining-paid-amount-input";
import { useArPaymentAccountingSync } from "../hooks/use-ar-accounting-sync";
import { useArLoadPaymentsQuery } from "../hooks/use-ar-load-payments-query";
import {
  useCreateArLoadPaymentMutation,
  useDeleteArLoadPaymentMutation,
  useUpdateArLoadPaymentMutation,
} from "../hooks/use-ar-load-payment-mutations";
import { getArInvoiceLinePaymentsColumns } from "./ar-invoice-line-payments-columns";
import { ArInvoiceLineHeading } from "./ar-invoice-line-section";
import { ArLoadPaymentFormDialog } from "./ar-load-payment-form-dialog";

const money = (value: string | null | undefined) =>
  value != null && value !== "" ? formatArMoney(value) : "—";

/** "the payment of $500.00 (Nov 3, 2026)" — which row a notice under the table speaks of. */
const paymentSubject = (payment: ArLoadPaymentRead): string => {
  const date = formatArDate(payment.payment_date);
  return `the payment of ${money(payment.amount)}${date === "—" ? "" : ` (${date})`}`;
};

export type ArInvoiceLinePaymentsSectionProps = {
  loadUuid: string;
  /** The line's own uuid — keeps its detail fresh after an edit, pending or not. */
  invoiceUuid?: string | null;
  batchUuid?: string | null;
  initialPayments?: ArLoadPaymentRead[];
  /** What the customer was billed (`invoice_amount + invoiced_fees_total`) — what "fill" pays off. */
  billedTotal?: string | null;
  invoiceAmount?: string | null;
  amountReceived?: string | null;
  lineAmount?: string | null;
  /** The invoice's company — a payment carries none of its own. */
  companyUuid?: string | null;
  /**
   * The invoice's accounting-sync offer (`useArInvoiceAccountingSync`): when it
   * is offered, each payment gets its own Sync button. Absent where the invoice
   * has none (the load page's tab) — the column then only shows where a payment
   * stands, and only once one has been synced.
   */
  accountingSync?: { offered: boolean; systemName: string };
};

export function ArInvoiceLinePaymentsSection({
  loadUuid,
  invoiceUuid = null,
  batchUuid = null,
  initialPayments = [],
  billedTotal = null,
  invoiceAmount = null,
  amountReceived = null,
  lineAmount = null,
  companyUuid,
  accountingSync,
}: ArInvoiceLinePaymentsSectionProps) {
  const resolvedLoadUuid = loadUuid.trim();
  // Fees / payments are line-level writes on the batch — one RBAC switch here
  // locks the Add button and the row Edit / Delete controls together.
  const canUpdate = useCan(PERMISSIONS.AR_BATCH_UPDATE);
  // No filter panel here (yet): Figma's invoice-line page puts only the section
  // title and its "+ Add payment" button over the table. Bring back
  // `useQueryConfig` + `QueryFilterButton/Panel` when the design asks for it.
  const paymentsQuery = useArLoadPaymentsQuery(resolvedLoadUuid, { limit: 100 });
  const createMutation = useCreateArLoadPaymentMutation();
  const updateMutation = useUpdateArLoadPaymentMutation();
  const deleteMutation = useDeleteArLoadPaymentMutation();
  const paymentSync = useArPaymentAccountingSync({
    invoiceUuid,
    loadUuid: resolvedLoadUuid,
    companyUuid,
  });
  const canSync = canUpdate && accountingSync?.offered === true;
  // A row's Sync button opens the dialog: the platform is picked there, and the
  // sync then runs as a background task (the card in the bottom corner).
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);
  // In automatic mode a payment that was just added, changed or deleted goes to
  // the books (or leaves them) by itself a few seconds later. Skipped only when
  // the host knows there is no sync to wait for; a host that says nothing gets
  // the two extra reads rather than a stale column.
  const followUpSync = () => {
    if (accountingSync?.offered !== false) paymentSync.followUp();
  };

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<ArLoadPaymentRead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ArLoadPaymentRead | null>(null);

  const fillAmount = useMemo(
    () =>
      getRemainingPaidAmountInputFromAmounts(
        billedTotal,
        amountReceived,
        invoiceAmount,
        lineAmount,
      ),
    [amountReceived, billedTotal, invoiceAmount, lineAmount],
  );

  const createForm = useForm<ArLoadPaymentFormValues>({
    resolver: zodResolver(arLoadPaymentFormSchema),
    defaultValues: emptyArLoadPaymentFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const editForm = useForm<ArLoadPaymentFormValues>({
    resolver: zodResolver(arLoadPaymentFormSchema),
    defaultValues: emptyArLoadPaymentFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const payments = paymentsQuery.data?.items ?? initialPayments;
  const isBusy = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;
  const isTableLoading =
    paymentsQuery.isLoading && payments.length === 0 && initialPayments.length === 0;

  const cancelCreate = () => {
    setIsCreateOpen(false);
    createForm.reset(emptyArLoadPaymentFormValues());
  };

  const cancelEdit = () => {
    setEditingPayment(null);
    editForm.reset(emptyArLoadPaymentFormValues());
  };

  const handleStartCreate = () => {
    cancelEdit();
    createForm.reset(emptyArLoadPaymentFormValues());
    setIsCreateOpen(true);
  };

  const handleStartEdit = useCallback(
    (payment: ArLoadPaymentRead) => {
      setIsCreateOpen(false);
      createForm.reset(emptyArLoadPaymentFormValues());
      setEditingPayment(payment);
      editForm.reset(arLoadPaymentReadToFormValues(payment));
    },
    [createForm, editForm],
  );

  const handleStartDelete = useCallback((payment: ArLoadPaymentRead) => {
    setDeleteTarget(payment);
  }, []);

  // The accounting system's column: there once a payment has a sync record or
  // the invoice is offered the sync — never an empty column on a company
  // without QuickBooks.
  const hasSyncedPayment = payments.some((payment) => payment.accounting_sync);
  const showSyncColumn = canSync || hasSyncedPayment;
  // What the Delete dialog calls the system a payment is also booked in.
  const syncSystemName =
    accountingSync?.systemName ??
    accountingSystemName(
      payments.find((payment) => payment.accounting_sync)?.accounting_sync?.provider_key,
    );
  const requestPaymentSync = paymentSync.dialogRequest;

  const columns = useMemo(
    () =>
      getArInvoiceLinePaymentsColumns({
        isBusy,
        onEdit: handleStartEdit,
        onDelete: handleStartDelete,
        sync: showSyncColumn
          ? {
              onSync: canSync
                ? (payment) =>
                    setSyncRequest(
                      requestPaymentSync({
                        uuid: payment.uuid,
                        // "payment of $500.00 (Nov 3, 2026)"
                        label: paymentSubject(payment).replace(/^the /, ""),
                      }),
                    )
                : undefined,
            }
          : undefined,
      }).filter((column) => canUpdate || column.id !== "actions"),
    [
      handleStartDelete,
      handleStartEdit,
      isBusy,
      canUpdate,
      showSyncColumn,
      canSync,
      requestPaymentSync,
    ],
  );

  const handleCreateSubmit = createForm.handleSubmit(async (values) => {
    if (!resolvedLoadUuid) {
      showErrorToast("Load is required to add a payment.");
      return;
    }
    try {
      await createMutation.mutateAsync({
        loadUuid: resolvedLoadUuid,
        invoiceUuid,
        batchUuid,
        data: arLoadPaymentFormValuesToCreate(values),
      });
      toast.success("Payment added.");
      followUpSync();
      cancelCreate();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  });

  const handleEditSubmit = editForm.handleSubmit(async (values) => {
    if (!editingPayment) return;
    try {
      await updateMutation.mutateAsync({
        loadUuid: resolvedLoadUuid,
        paymentUuid: editingPayment.uuid,
        invoiceUuid,
        batchUuid,
        data: arLoadPaymentFormValuesToUpdate(values),
      });
      toast.success("Payment updated.");
      followUpSync();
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
        paymentUuid: deleteTarget.uuid,
        invoiceUuid,
        batchUuid,
      });
      toast.success("Payment removed.");
      followUpSync();
      setDeleteTarget(null);
      if (editingPayment?.uuid === deleteTarget.uuid) {
        cancelEdit();
      }
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const tableId = resolvedLoadUuid
    ? `ar-invoice-line-payments-${resolvedLoadUuid}`
    : "ar-invoice-line-payments";

  return (
    <div>
      <div className="flex max-h-[min(360px,50vh)] min-h-[140px] flex-col">
        <DataGridTable
          tableId={tableId}
          columns={columns}
          data={payments}
          getRowId={(row) => row.uuid}
          isLoading={isTableLoading}
          compactLayout
          virtualized={false}
          estimatedRowHeight={40}
          enableUserColumnPinLeft={false}
          enableUserColumnPinRight={false}
          renderToolbarLeft={() => <ArInvoiceLineHeading>Payments</ArInvoiceLineHeading>}
          renderToolbarEnd={
            canUpdate ? (
              // Figma 2819:48816 — a white 36px pill with the blue label, not the
              // filled primary button the drawer used.
              <Button
                type="button"
                variant="outline"
                className="h-9 shrink-0 px-4 text-sm font-medium text-primary"
                disabled={isBusy || !resolvedLoadUuid}
                onClick={handleStartCreate}
              >
                <IconPlus className="size-4" aria-hidden="true" />
                Add payment
              </Button>
            ) : undefined
          }
        />
      </div>

      {/* Why a payment's last sync failed — a row has room for the word only. */}
      {payments.map((payment) => (
        <AccountingSyncFailureNotice
          key={payment.uuid}
          sync={payment.accounting_sync}
          subject={paymentSubject(payment)}
          className="mt-2"
        />
      ))}

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />

      <ArLoadPaymentFormDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        title="Add payment"
        description="Enter payment date, reference, amount, and optional note."
        form={createForm}
        isSaving={createMutation.isPending}
        submitLabel="Add payment"
        savingLabel="Adding…"
        fillAmount={fillAmount}
        onSubmit={handleCreateSubmit}
        onCancel={cancelCreate}
      />

      <ArLoadPaymentFormDialog
        open={editingPayment !== null}
        onOpenChange={(open) => {
          if (!open) cancelEdit();
        }}
        title="Edit payment"
        description="Update payment details for this invoice line."
        form={editForm}
        isSaving={updateMutation.isPending}
        submitLabel="Save"
        savingLabel="Saving…"
        fillAmount={fillAmount}
        onSubmit={handleEditSubmit}
        onCancel={cancelEdit}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete payment?"
        description={
          <>
            This removes the payment of{" "}
            <span className="font-medium text-foreground">
              {deleteTarget ? money(deleteTarget.amount) : "—"}
            </span>{" "}
            from this invoice line. This action cannot be undone.
            {/* The row is gone once deleted, and with it the row's own Sync
                button: say now how the payment leaves the books. */}
            {isInAccountingBooks(deleteTarget?.accounting_sync) ? (
              <>
                {" "}
                It is also in {syncSystemName}. Automatic sync takes it out there by itself; with
                manual sync, press Sync on the invoice afterwards.
              </>
            ) : null}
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
