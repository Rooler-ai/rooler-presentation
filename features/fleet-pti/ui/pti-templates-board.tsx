"use client";

import { useMemo, useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  ConfirmDialog,
  showErrorToast,
  showSuccessToast,
  useScopedRouter,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { IconPlus } from "@/shared/ui/icons";

import {
  useDeletePtiTemplateMutation,
  useMakeDefaultPtiTemplateMutation,
} from "../hooks/use-pti-template-mutations";
import { usePtiTemplatesQuery } from "../hooks/use-pti-templates-query";
import type { PTITemplateListItem } from "../model/types";
import { getPtiTemplatesColumns } from "./pti-templates-columns";

export interface PtiTemplatesBoardProps {
  basePath?: string;
}

/**
 * Fleet > PTI > Templates (Figma 2264:182288): the templates grid under a
 * section header carrying only the table-settings gear and the create CTA — the
 * design gives this tab no search or filters.
 */
export function PtiTemplatesBoard({ basePath }: PtiTemplatesBoardProps = {}) {
  const router = useScopedRouter();
  const { data, isLoading } = usePtiTemplatesQuery();
  const deleteMutation = useDeletePtiTemplateMutation();
  const { mutate: makeDefault } = useMakeDefaultPtiTemplateMutation();

  const [pendingDelete, setPendingDelete] = useState<PTITemplateListItem | null>(null);

  const root = basePath ?? "/fleet/pti/templates";
  const canCreate = useCan(PERMISSIONS.PTI_CREATE);
  const canUpdate = useCan(PERMISSIONS.PTI_UPDATE);
  const canDelete = useCan(PERMISSIONS.PTI_DELETE);

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getPtiTemplatesColumns({
        canUpdate,
        canDelete,
        onEdit: (template) => router.push(`${root}/${template.uuid}`),
        onMakeDefault: (template) => makeDefault(template.uuid),
        onDelete: setPendingDelete,
        showCompany,
      }),
    [root, router, canUpdate, canDelete, showCompany, makeDefault],
  );

  const handleDelete = async (template: PTITemplateListItem) => {
    try {
      await deleteMutation.mutateAsync(template.uuid);
      showSuccessToast("Template deleted");
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <DataGridTable
        tableId="pti-templates"
        autoHeight
        columns={columns}
        data={data ?? []}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        emptyState="No PTI templates yet — add one to define the steps drivers complete."
        onRowClick={(row) => router.push(`${root}/${row.uuid}`)}
        // Section look (Figma 2264:185795): ruled columns inside the grid frame.
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        renderToolbarLeft={() => <p className="text-lg font-semibold text-label">Templates</p>}
        renderToolbarAfterSettings={
          canCreate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => router.push(`${root}/new`)}
            >
              <IconPlus className="mr-1.5 size-4" />
              Add Templates
            </Button>
          ) : undefined
        }
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => (!open ? setPendingDelete(null) : undefined)}
        title="Delete this template?"
        description={
          <>
            {pendingDelete?.name} will be removed. Schedules already using it keep running until
            they are pointed at another template.
          </>
        }
        onConfirm={() => {
          if (pendingDelete) void handleDelete(pendingDelete);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

export default PtiTemplatesBoard;
