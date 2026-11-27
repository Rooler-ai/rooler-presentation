"use client";

import { useMemo, useState, type ReactNode } from "react";

import type { EsignFormRead } from "@/shared/api/generated/models";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";

import { useDeleteEsignFormMutation } from "../hooks/use-esign-settings";
import { getEsignFormColumns } from "./esign-form-columns";

/**
 * The Documents tab (`GET /esign/forms`; Figma 6410:112931): one grid row per
 * document — name over its chips (source, starter draft, parts to fill in,
 * place the signature, Rooler has an update), rule, version, the packages
 * it's in, and Edit (View for an IRS form) / Delete. A 409 on delete shows
 * as sent.
 */
export function EsignDocumentsList({
  forms,
  isLoading = false,
  canSend,
  actions,
  onSelectionChange,
}: {
  forms: EsignFormRead[];
  isLoading?: boolean;
  canSend: boolean;
  /** The tab's buttons (Import a PDF, New document), right-aligned over the grid (Figma 6410:112961). */
  actions?: ReactNode;
  /** Turns on the row checkboxes (Figma 6452:120507) — the checked documents go to "Send (N)". */
  onSelectionChange?: (formUuids: string[]) => void;
}) {
  const remove = useDeleteEsignFormMutation();
  const [deleting, setDeleting] = useState<EsignFormRead | null>(null);
  const columns = useMemo(() => getEsignFormColumns({ canSend, onDelete: setDeleting }), [canSend]);

  const confirmDelete = () => {
    if (!deleting) return;
    remove.mutate(deleting.uuid, {
      onSuccess: () => {
        showSuccessToast(`${deleting.name} deleted.`);
        setDeleting(null);
      },
      onError: (error) => {
        showApiErrorToast(error, "Couldn't delete the document");
        setDeleting(null);
      },
    });
  };

  return (
    <>
      <DataGridTable
        tableId="esign-forms"
        columns={columns}
        data={forms}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        autoHeight
        estimatedRowHeight={72}
        hideViewOptions
        enableSelection={Boolean(onSelectionChange)}
        onSelectionChange={onSelectionChange}
        disableBulkActionsBar
        renderToolbar={() =>
          actions ? (
            <div className="flex flex-wrap items-center justify-end gap-2 pb-2">{actions}</div>
          ) : null
        }
        emptyState="No documents yet. Write one in Rooler, or import a PDF and place the fields on it."
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(next) => {
          if (!next && !remove.isPending) setDeleting(null);
        }}
        title={`Delete ${deleting?.name ?? "this document"}?`}
        description="Packages already sent keep their copy. A document in an active package can't be deleted."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </>
  );
}
