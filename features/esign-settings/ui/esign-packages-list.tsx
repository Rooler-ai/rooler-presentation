"use client";

import { useMemo, type ReactNode } from "react";

import type { EsignFormRead, EsignTemplateRead } from "@/shared/api/generated/models";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";

import { useSyncEsignTemplateMutation } from "../hooks/use-esign-settings";
import { getEsignPackageColumns } from "./esign-package-columns";

/**
 * The Packages tab (`GET /esign/templates`; Figma 6396:106815): packages
 * built from documents (Edit, the blanks warning) and older templates mapped
 * by hand in Documenso, read-only with Sync and "Edit in Documenso", on a
 * grid with the tab's buttons in its toolbar row.
 */
export function EsignPackagesList({
  templates,
  forms,
  isLoading = false,
  canSend,
  onEdit,
  onSend,
  actions,
}: {
  templates: EsignTemplateRead[];
  forms: EsignFormRead[];
  isLoading?: boolean;
  canSend: boolean;
  onEdit: (template: EsignTemplateRead) => void;
  onSend: (template: EsignTemplateRead) => void;
  /** The tab's buttons (Import a PDF, New package), right-aligned over the grid (Figma 6396:111175). */
  actions?: ReactNode;
}) {
  const sync = useSyncEsignTemplateMutation();
  const syncingUuid = sync.isPending ? (sync.variables ?? null) : null;
  const formsByUuid = useMemo(() => new Map(forms.map((f) => [f.uuid, f])), [forms]);

  const columns = useMemo(
    () =>
      getEsignPackageColumns({
        formsByUuid,
        actions: {
          canSend,
          onEdit,
          onSend,
          syncingUuid,
          onSync: (template) =>
            sync.mutate(template.uuid, {
              onSuccess: (synced) =>
                showSuccessToast(`Synced from Documenso. Now version ${synced.version}.`),
              onError: (error) => showApiErrorToast(error, "Couldn't sync the template"),
            }),
        },
      }),
    // `sync.mutate` is stable; the columns follow what the cells read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [formsByUuid, canSend, onEdit, onSend, syncingUuid],
  );

  return (
    <DataGridTable
      tableId="esign-templates"
      columns={columns}
      data={templates}
      getRowId={(row) => row.uuid}
      isLoading={isLoading}
      autoHeight
      estimatedRowHeight={60}
      hideViewOptions
      getRowClassName={(row) => (row.is_active ? undefined : "opacity-60")}
      renderToolbar={() =>
        actions ? (
          <div className="flex flex-wrap items-center justify-end gap-2 pb-2">{actions}</div>
        ) : null
      }
      emptyState="No packages yet. Put documents in order to make one: who gets it, and what is sent on the start date."
    />
  );
}
