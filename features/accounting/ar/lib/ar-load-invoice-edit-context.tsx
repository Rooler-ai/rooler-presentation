"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import * as React from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { arInvoiceLineEditFormSchema, type ArInvoiceLineEditFormValues } from "@/shared/schemas";

import type { ArInvoiceDetailRead, ArInvoiceLineUpdate } from "@/shared/api/generated/models";

import { useArInvoiceLineDetailQuery } from "../hooks/use-ar-invoice-line-detail-query";
import {
  useRegenerateArInvoiceMutation,
  useUpdateArBatchLoadLineMutation,
} from "../hooks/use-ar-batch-load-mutations";
import type { ArBatchLoadEditableInvoiceStatus } from "../model/load-invoice-status-config";

const moneyValue = (value: string | null | undefined): string => value?.trim() ?? "";
/** API datetimes may carry a time part; the date fields read the calendar day. */
const dateValue = (value: string | null | undefined): string => value?.slice(0, 10) ?? "";
const yesNoValue = (value: boolean | null | undefined): "" | "yes" | "no" =>
  value == null ? "" : value ? "yes" : "no";

const toFormValues = (line: ArInvoiceDetailRead | null): ArInvoiceLineEditFormValues => ({
  loadInvoiceStatus: line?.load_invoice_status ?? "pending",
  invoiceAmount: moneyValue(line?.invoice_amount),
  advanceAmount: moneyValue(line?.advance_amount),
  reserveAmount: moneyValue(line?.reserve_amount),
  fundedAt: dateValue(line?.funded_at),
  reserveReleasedAt: dateValue(line?.reserve_released_at),
  isRecourse: yesNoValue(line?.is_recourse),
});

/** Emptying a field clears it; `null` is what the API reads as "no value". */
const orNull = (value: string): string | null => (value.trim() === "" ? null : value.trim());

export interface ArLoadInvoiceEditContextValue {
  /** This load's invoice line — the same cached read the tab renders. */
  line: ArInvoiceDetailRead | null;
  isLoading: boolean;
  isEditing: boolean;
  /** False when the viewer lacks the permission, there is no line, or the batch is paid. */
  canEdit: boolean;
  startEditing: () => void;
  cancelEditing: () => void;
  save: () => void;
  isSaving: boolean;
  form: UseFormReturn<ArInvoiceLineEditFormValues>;
  /** The stored PDF is frozen and rebuildable — see the comment on the check below. */
  canRegenerate: boolean;
  regenerate: () => Promise<void>;
  isRegenerating: boolean;
}

const ArLoadInvoiceEditContext = React.createContext<ArLoadInvoiceEditContextValue | null>(null);

/**
 * Edit state for the load page's Invoice tab, shared between the page header
 * (Edit / Cancel / Save) and the tab itself (which renders the fields).
 *
 * It lives in a context because those two are rendered by different layers:
 * the header belongs to `features/loads`, which may not reach into AR, so both
 * sides are composed at the app layer and meet here.
 */
export function ArLoadInvoiceEditProvider({
  loadUuid,
  invoiceUuid,
  batchUuid,
  children,
}: {
  loadUuid: string;
  /** From `GET /loads/{uuid}/ar`. Null only while the load has no invoice line yet. */
  invoiceUuid: string | null;
  batchUuid: string | null;
  children: React.ReactNode;
}) {
  const canUpdate = useCan(PERMISSIONS.AR_BATCH_UPDATE);
  const { data: line, isLoading } = useArInvoiceLineDetailQuery(invoiceUuid);
  const { mutateAsync: updateLine, isPending: isSaving } = useUpdateArBatchLoadLineMutation();
  const { mutateAsync: regenerateInvoice, isPending: isRegenerating } =
    useRegenerateArInvoiceMutation();
  const [isEditing, setIsEditing] = React.useState(false);

  const form = useForm<ArInvoiceLineEditFormValues>({
    resolver: zodResolver(arInvoiceLineEditFormSchema),
    defaultValues: toFormValues(null),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // A different load (or a line that finished loading) resets the draft.
  React.useEffect(() => {
    setIsEditing(false);
  }, [invoiceUuid]);

  // A paid batch is terminal — the API refuses every line edit on it.
  const canEdit = canUpdate && Boolean(invoiceUuid) && line?.batch_status !== "paid";

  /**
   * Regeneration only applies to a document that is actually frozen: the
   * backend leaves the stored PDF alone once the invoice reached the factor,
   * and that is per line — on a `delivery_failed` batch some lines landed and
   * some didn't. A line with no batch renders live (nothing is cached), and a
   * `paid` batch is terminal; the endpoint 409s on both.
   */
  const canRegenerate =
    canUpdate &&
    Boolean(invoiceUuid) &&
    Boolean(batchUuid) &&
    Boolean(line?.is_delivered) &&
    line?.batch_status !== "paid";

  const startEditing = React.useCallback(() => {
    form.reset(toFormValues(line ?? null));
    setIsEditing(true);
  }, [form, line]);

  const cancelEditing = React.useCallback(() => {
    form.reset(toFormValues(line ?? null));
    setIsEditing(false);
  }, [form, line]);

  const save = React.useCallback(() => {
    void form.handleSubmit(async (values) => {
      if (!invoiceUuid) return;
      // PATCH means omitted stays untouched, so only what the user actually
      // changed is sent — a field left alone is never re-asserted.
      const dirty = form.formState.dirtyFields;
      const data: ArInvoiceLineUpdate = {};
      if (dirty.loadInvoiceStatus) {
        data.load_invoice_status = values.loadInvoiceStatus as ArBatchLoadEditableInvoiceStatus;
      }
      if (dirty.invoiceAmount) data.invoice_amount = orNull(values.invoiceAmount);
      if (dirty.advanceAmount) data.advance_amount = orNull(values.advanceAmount);
      if (dirty.reserveAmount) data.reserve_amount = orNull(values.reserveAmount);
      if (dirty.fundedAt) data.funded_at = orNull(values.fundedAt);
      if (dirty.reserveReleasedAt) data.reserve_released_at = orNull(values.reserveReleasedAt);
      if (dirty.isRecourse) {
        data.is_recourse = values.isRecourse === "" ? null : values.isRecourse === "yes";
      }

      if (Object.keys(data).length === 0) {
        setIsEditing(false);
        return;
      }

      try {
        await updateLine({ invoiceUuid, batchUuid, loadUuid, data });
        toast.success("Invoice updated");
        setIsEditing(false);
      } catch (error) {
        showErrorToast(getApiErrorMessage(error, "Failed to update invoice"));
      }
    })();
  }, [batchUuid, form, invoiceUuid, loadUuid, updateLine]);

  const regenerate = React.useCallback(async () => {
    if (!invoiceUuid) return;
    try {
      await regenerateInvoice({ invoiceUuid, batchUuid });
      toast.success("Rebuilding the invoice PDF — it will refresh in a moment.");
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Failed to rebuild the invoice PDF"));
    }
  }, [batchUuid, invoiceUuid, regenerateInvoice]);

  const value = React.useMemo(
    (): ArLoadInvoiceEditContextValue => ({
      line: line ?? null,
      isLoading,
      isEditing,
      canEdit,
      startEditing,
      cancelEditing,
      save,
      isSaving,
      form,
      canRegenerate,
      regenerate,
      isRegenerating,
    }),
    [
      line,
      isLoading,
      isEditing,
      canEdit,
      startEditing,
      cancelEditing,
      save,
      isSaving,
      form,
      canRegenerate,
      regenerate,
      isRegenerating,
    ],
  );

  return (
    <ArLoadInvoiceEditContext.Provider value={value}>{children}</ArLoadInvoiceEditContext.Provider>
  );
}

/**
 * The Invoice tab's edit state, or null outside a provider — the tab renders
 * read-only in that case, which is what it did before editing existed.
 */
export function useArLoadInvoiceEdit(): ArLoadInvoiceEditContextValue | null {
  return React.useContext(ArLoadInvoiceEditContext);
}
