"use client";

import { useState } from "react";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  DetailEditActions,
  DetailPageHeader,
  copyToClipboardWithToast,
  useScopedRouter,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconDotsVertical } from "@/shared/ui/icons";

import {
  useArchiveMaintenanceMutation,
  useDeleteMaintenanceMutation,
} from "../../hooks/use-maintenance-mutations";
import type { MaintenanceRead } from "../../model/types";
import { CompleteServiceDialog } from "./complete-service-dialog";
import { MaintenanceEditRail } from "./edit/maintenance-edit-rail";
import { useMaintenanceEditMode } from "./edit/use-maintenance-edit-mode";
import { MaintenanceDetailRail } from "./maintenance-detail-rail";
import { MaintenanceServiceRecordsSection } from "./maintenance-service-records-section";
import { MaintenanceTasksSection } from "./maintenance-tasks-section";

export interface MaintenanceDetailViewProps {
  maintenance: MaintenanceRead;
  /** Where the back arrow goes — and where the page lands after a delete. */
  backHref: string;
}

/**
 * The loaded maintenance record on the fleet-task page canon: a 54px bar with
 * Edit → Cancel / Save and an overflow menu, then a band of `bg-surface` cards
 * on the secondary background — task lines and service history in the main
 * column; the details card (name, fields, description) and the two tracking
 * cards in the right rail.
 *
 * The page is read-only until Edit is pressed and nothing is written while
 * typing; task lines and service records are child records and stay live.
 */
export function MaintenanceDetailView({ maintenance: m, backHref }: MaintenanceDetailViewProps) {
  const router = useScopedRouter();
  const archiveMutation = useArchiveMaintenanceMutation();
  const deleteMutation = useDeleteMaintenanceMutation();
  const edit = useMaintenanceEditMode(m);
  const canUpdate = useCan(PERMISSIONS.MAINTENANCE_UPDATE);

  const [completeOpen, setCompleteOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const number =
    m.maintenance_number != null ? `Maintenance #${m.maintenance_number}` : "this maintenance";

  const handleArchive = () =>
    archiveMutation.mutate(
      { uuid: m.uuid, archived: !m.is_archived },
      {
        onSuccess: () => showSuccessToast(m.is_archived ? "Unarchived" : "Archived"),
        onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to update")),
      },
    );

  const handleDelete = () =>
    deleteMutation.mutate(m.uuid, {
      onSuccess: () => {
        showSuccessToast("Maintenance deleted");
        // The record this page renders is gone — go back where we came from
        // rather than leave a 404 on screen.
        router.push(backHref);
      },
      onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to delete")),
    });

  return (
    <>
      {/* The bar names the record by number (Figma 4469:70934: "Maintenance #2");
          its title leads the rail card. No bottom rule — the 4px band under it
          is the columns' `pt-1`. */}
      <DetailPageHeader
        title={
          m.maintenance_number != null ? `Maintenance #${m.maintenance_number}` : "Maintenance"
        }
        backHref={backHref}
        // No rule here: the row alone, 54px (the shared box is 55 with its rule).
        className="h-[54px] border-b-0"
      >
        <DetailEditActions
          isEditing={edit.isEditing}
          onStartEdit={canUpdate ? edit.startEditing : undefined}
          onCancel={edit.cancelEditing}
          onSave={() => void edit.submitEdit()}
          isSaving={edit.isSaving}
          editLabel="Edit maintenance"
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="size-9 p-0" aria-label="More maintenance actions">
              <IconDotsVertical className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onSelect={() => void copyToClipboardWithToast(window.location.href, "Link")}
            >
              Copy link
            </DropdownMenuItem>
            <Can permission={PERMISSIONS.MAINTENANCE_UPDATE}>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={archiveMutation.isPending} onSelect={handleArchive}>
                {m.is_archived ? "Unarchive" : "Archive"}
              </DropdownMenuItem>
            </Can>
            <Can permission={PERMISSIONS.MAINTENANCE_DELETE}>
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                Delete
              </DropdownMenuItem>
            </Can>
          </DropdownMenuContent>
        </DropdownMenu>
      </DetailPageHeader>

      {/* Cards separated by 4px `bg-surface-secondary` gutters. `min-w-0` on the
          main column is what lets the task-lines table scroll inside its own
          frame instead of pushing the rail off screen. */}
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary pt-1 xl:flex-row xl:overflow-visible">
        <main className="flex min-w-0 flex-1 flex-col gap-1 xl:overflow-y-auto">
          <MaintenanceTasksSection maintenanceUuid={m.uuid} tasks={m.tasks ?? []} />

          <MaintenanceServiceRecordsSection
            maintenanceUuid={m.uuid}
            onMarkServiced={() => setCompleteOpen(true)}
            canMarkServiced={canUpdate}
          />
        </main>

        <aside className="flex w-full shrink-0 flex-col gap-1 xl:w-[412px] xl:overflow-y-auto">
          {edit.isEditing ? (
            <MaintenanceEditRail form={edit.form} maintenance={m} />
          ) : (
            <MaintenanceDetailRail maintenance={m} />
          )}
        </aside>
      </div>

      {/* Mounted at view level, NOT inside the DropdownMenuContent — that content
          unmounts its children on close and would tear the dialog down with it. */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this maintenance?"
        description={`This permanently removes ${number}. This action cannot be undone.`}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />

      <CompleteServiceDialog
        maintenanceUuid={m.uuid}
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
      />
    </>
  );
}
