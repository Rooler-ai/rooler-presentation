"use client";

import React, { useCallback, useMemo, useState } from "react";
import { CirclePlus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { ConfirmDialog, showErrorToast, showSuccessToast, useShowCompanyColumn } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useInfiniteContactsQuery } from "../hooks/use-contacts-query";
import { useDeleteContactMutation } from "../hooks/use-contact-mutations";
import { getContactColumns } from "./contacts-columns";
import { ContactFormDrawer } from "./contact-form-drawer";
import { ContactDetailDrawer } from "./contact-detail-drawer";
import { getContactName } from "../lib/format";
import type { ContactRead, ContactsListContactsKind } from "../model/types";

/**
 * Contacts directory (General → Contacts). Data comes from
 * `/api/v1/core/contacts`, which requires a `kind` (person | org), so a toolbar
 * toggle switches between the two lists. Rows open a detail drawer; create/edit
 * use a shared form drawer and delete is confirmed inline.
 */
export function ContactsTable() {
  const [kind, setKind] = useState<ContactsListContactsKind>("person");
  const [createOpen, setCreateOpen] = useState(false);
  const [detailUuid, setDetailUuid] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<ContactRead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactRead | null>(null);

  const {
    rows,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteContactsQuery({
    kind,
  });

  const deleteMutation = useDeleteContactMutation();

  const canCreate = useCan(PERMISSIONS.CONTACT_CREATE);
  const canUpdate = useCan(PERMISSIONS.CONTACT_UPDATE);
  const canDelete = useCan(PERMISSIONS.CONTACT_DELETE);
  // People rows name their company only while the page spans several.
  const showCompanyColumn = useShowCompanyColumn();
  const showCompany = kind === "person" && showCompanyColumn;

  const openDetail = useCallback((row: ContactRead) => setDetailUuid(row.uuid), []);
  const openEdit = useCallback((row: ContactRead) => setEditTarget(row), []);
  const requestDelete = useCallback((row: ContactRead) => setDeleteTarget(row), []);

  const handleConfirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    const { uuid } = deleteTarget;
    deleteMutation.mutate(uuid, {
      onSuccess: () => {
        showSuccessToast("Contact deleted.");
        setDeleteTarget(null);
        // Close the detail drawer if it was open for this contact.
        setDetailUuid((current) => (current === uuid ? null : current));
      },
      onError: (err) => showErrorToast(getErrorMessage(err)),
    });
  }, [deleteTarget, deleteMutation]);

  const columns = useMemo(
    () =>
      getContactColumns({
        canUpdate,
        canDelete,
        onOpen: openDetail,
        onEdit: openEdit,
        onDelete: requestDelete,
        showCompany,
      }),
    [canUpdate, canDelete, openDetail, openEdit, requestDelete, showCompany],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {isError ? (
        <div
          role="alert"
          className="flex shrink-0 flex-col gap-3 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-destructive">{getErrorMessage(error)}</p>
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

      <DataGridTable
        tableId="contacts"
        autoHeight
        columns={columns}
        data={rows}
        getRowId={(row: ContactRead) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderToolbarLeft={() => (
          <Tabs value={kind} onValueChange={(v) => setKind(v as ContactsListContactsKind)}>
            <TabsList>
              <TabsTrigger value="person">People</TabsTrigger>
              <TabsTrigger value="org">Organizations</TabsTrigger>
            </TabsList>
          </Tabs>
        )}
        renderToolbarRight={() =>
          canCreate ? (
            <Button className="h-8 cursor-pointer" onClick={() => setCreateOpen(true)}>
              <CirclePlus className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Create Contact</span>
              <span className="sm:hidden">Create</span>
            </Button>
          ) : null
        }
      />

      {canCreate ? (
        <ContactFormDrawer open={createOpen} onOpenChange={setCreateOpen} defaultKind={kind} />
      ) : null}

      <ContactFormDrawer
        open={editTarget !== null}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        contact={editTarget}
      />

      <ContactDetailDrawer
        open={detailUuid !== null}
        onOpenChange={(open) => {
          if (!open) setDetailUuid(null);
        }}
        contactUuid={detailUuid}
        onEdit={canUpdate ? openEdit : undefined}
        onDelete={canDelete ? requestDelete : undefined}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this contact?"
        description={
          <>
            This removes{" "}
            <span className="font-medium text-foreground">
              {deleteTarget ? getContactName(deleteTarget) : ""}
            </span>{" "}
            from your contacts. This action cannot be undone.
          </>
        }
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export default React.memo(ContactsTable);
