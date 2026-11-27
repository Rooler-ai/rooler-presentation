"use client";

import React, { useCallback, useMemo, useState } from "react";
import type { Table as TanstackTable } from "@/shared/ui/data-grid-table";
import { CirclePlus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { TableFilter } from "@/shared/ui/table-toolbar";
import {
  ConfirmDialog,
  showErrorToast,
  showSuccessToast,
  useScopedRouter,
  useShowCompanyColumn,
} from "@/shared/ui";
import { getApiErrorMessage, getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import type { GeneralIssueStatus, GeneralIssueUpdate } from "@/shared/api/generated/models";
import {
  GeneralIssueFormDrawer,
  type GeneralIssueFormMode,
} from "@/features/general-issues/ui/create-general-issue-form";

import {
  useDeleteGeneralIssueMutation,
  useInfiniteGeneralIssuesQuery,
  useInlineUpdateGeneralIssueMutation,
} from "../hooks";
import type { GeneralIssueRow } from "../model";
import { getGeneralIssueColumns } from "./columns";

type FormState = { open: boolean; mode: GeneralIssueFormMode; row: GeneralIssueRow | null };

export function GeneralIssuesTable() {
  const router = useScopedRouter();
  const canCreate = useCan(PERMISSIONS.GENERAL_ISSUE_CREATE);
  const canUpdate = useCan(PERMISSIONS.GENERAL_ISSUE_UPDATE);
  const canDelete = useCan(PERMISSIONS.GENERAL_ISSUE_DELETE);
  const [form, setForm] = useState<FormState>({ open: false, mode: "create", row: null });
  const [deleteTarget, setDeleteTarget] = useState<GeneralIssueRow | null>(null);

  const {
    rows,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteGeneralIssuesQuery({
    sort: "created_at:desc",
    limit: 50,
  });

  const deleteMutation = useDeleteGeneralIssueMutation();
  const inlineUpdate = useInlineUpdateGeneralIssueMutation();

  const openCreate = useCallback(() => setForm({ open: true, mode: "create", row: null }), []);
  const openEdit = useCallback(
    (row: GeneralIssueRow) => setForm({ open: true, mode: "edit", row }),
    [],
  );

  // Prepared for the future Detail View — navigates to the (upcoming) detail route.
  const openDetail = useCallback(
    (row: GeneralIssueRow) => {
      router.push(`/general/issues/${row.uuid}`);
    },
    [router],
  );

  const handleChangeField = useCallback(
    (uuid: string, payload: GeneralIssueUpdate) => {
      inlineUpdate.mutate(
        { uuid, payload },
        {
          onSuccess: () => showSuccessToast("Issue updated."),
          onError: (err) => showErrorToast(getErrorMessage(err)),
        },
      );
    },
    [inlineUpdate],
  );

  const onChangeStatus = useCallback(
    (row: GeneralIssueRow, status: string) => {
      if (status === row.status) return;
      handleChangeField(row.uuid, { status: status as GeneralIssueStatus });
    },
    [handleChangeField],
  );

  const onChangePriority = useCallback(
    (row: GeneralIssueRow, priority: string) => {
      if (priority === (row.priority ?? "")) return;
      handleChangeField(row.uuid, { priority });
    },
    [handleChangeField],
  );

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getGeneralIssueColumns({
        isMutating: deleteMutation.isPending,
        canUpdate,
        canDelete,
        onOpen: openDetail,
        onEdit: openEdit,
        onDelete: setDeleteTarget,
        onChangeStatus,
        onChangePriority,
        showCompany,
      }),
    [
      showCompany,
      deleteMutation.isPending,
      canUpdate,
      canDelete,
      openDetail,
      openEdit,
      onChangeStatus,
      onChangePriority,
    ],
  );

  const renderToolbarRight = useCallback(
    (table: TanstackTable<GeneralIssueRow>) => (
      <>
        {canCreate ? (
          <Button className="h-8 cursor-pointer" onClick={openCreate}>
            <CirclePlus className="mr-2 h-4 w-4" />
            <span className="hidden sm:inline">Create Issue</span>
            <span className="sm:hidden">Create</span>
          </Button>
        ) : null}
        <TableFilter table={table} columns={table.getAllColumns()} />
      </>
    ),
    [canCreate, openCreate],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Issue deleted.");
      setDeleteTarget(null);
    } catch (err: unknown) {
      showErrorToast(getErrorMessage(err));
    }
  };

  const errorMessage = getApiErrorMessage(error, "Failed to load issues");

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      {isError ? (
        <div
          role="alert"
          className="flex shrink-0 flex-col gap-3 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-destructive">{errorMessage}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            {isFetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="general-issues-table-main"
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          enableUserColumnPinLeft
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          renderToolbarRight={renderToolbarRight}
        />
      </div>

      <GeneralIssueFormDrawer
        open={form.open}
        onOpenChange={(open) => setForm((prev) => ({ ...prev, open }))}
        mode={form.mode}
        issue={form.row?.raw ?? null}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Are you sure you want to delete this issue?"
        description={
          <>
            This permanently removes issue{" "}
            <span className="font-medium text-foreground">{deleteTarget?.title ?? ""}</span>. This
            action cannot be undone.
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

export default React.memo(GeneralIssuesTable);
