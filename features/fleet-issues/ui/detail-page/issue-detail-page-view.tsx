"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog } from "@/shared/ui";
import { DropdownMenuItem } from "@/shared/ui/components/dropdown-menu";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";

import { useIssueDetailQuery } from "../../hooks/use-issue-detail-query";
import { useArchiveIssueMutation, useDeleteIssueMutation } from "../../hooks/use-issue-mutations";
import type { IssueRead } from "../../model/types";
import { IssueDetailPageHeader } from "./issue-detail-page-header";
import { IssueEditSidebar } from "./edit/issue-edit-sidebar";
import { IssueEditTaskSection } from "./edit/issue-edit-task-section";
import { useIssueEditMode, type IssueEditMode } from "./edit/use-issue-edit-mode";
import { IssueDescriptionSection } from "./issue-description-section";
import { IssueDetailSidebar } from "./issue-detail-sidebar";
import { IssueLocationSection } from "./issue-location-section";
import { IssueTasksSection } from "./issue-tasks-section";
import {
  IssueShopActivity,
  IssueShopsPanel,
  IssueShopsProvider,
  useIssueShopsState,
} from "./shops";

export type IssueDetailPageViewProps = {
  issueUuid: string;
  /** Where the back arrow goes — `?from=` when present, else the issues table. */
  backHref: string;
};

/**
 * Fleet task detail page — ONE screen (Figma 3260:71262), built on the
 * load-details column skeleton: a 54px header, then three columns separated by
 * 4px `bg-surface-secondary` gutters — MAIN (flex-1: Location map, Description,
 * Task lines as three white cards), SHOPS (412px: the repair-shop hunt), RAIL
 * (412px: the record's own fields, then the shops used / viewed).
 *
 * The one map sits in the main column while the search that feeds it sits in
 * the shops column, so both read the shop hunt through `IssueShopsProvider`
 * rather than props. The rail carries half the task's fields in both modes, so
 * every column stacks rather than hides below `xl`.
 *
 * There are no tabs and no `?tab=`: the two former tabs are this one screen.
 *
 * No `overflow-*` on this frame or its columns. TenantShell's content div is
 * already the page scroller (`widgets/tenant-shell/ui/tenant-shell.tsx:77`), so
 * loads' `overflow-hidden` root — which is fed by its own route shell — would
 * collapse this page to zero height. The one exception is the Repair shops
 * column: at `xl` it is sticky with an EXPLICIT viewport height and scrolls its
 * result list inside (`shops/issue-shops-panel.tsx`) — bounded by a height, not
 * by a `min-h-0` chain that has nothing to shrink into.
 *
 * No slot props: `issues` is not registered as a notes / files / tags
 * owner_type, so there is nothing cross-feature to compose yet. When the
 * backend registers it, the slots belong on the ROUTE (a feature may not import
 * another feature), never inside this file.
 */
export function IssueDetailPageView({ issueUuid, backHref }: IssueDetailPageViewProps) {
  const router = useRouter();

  const { data: issue, isLoading, isError } = useIssueDetailQuery(issueUuid);

  const archiveMutation = useArchiveIssueMutation();
  const deleteMutation = useDeleteIssueMutation();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const taskNumber = issue?.issue_number != null ? `Task #${issue.issue_number}` : "Task";
  useBreadcrumbLabel(issueUuid, issue?.issue_number != null ? taskNumber : null);

  const handleArchive = () => {
    if (!issue) return;
    const nextArchived = !issue.is_archived;
    archiveMutation.mutate(
      { uuid: issue.uuid, archived: nextArchived },
      {
        onSuccess: () => showSuccessToast(nextArchived ? "Task archived." : "Task unarchived."),
        onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to update")),
      },
    );
  };

  const handleDelete = () => {
    if (!issue) return;
    deleteMutation.mutate(issue.uuid, {
      onSuccess: () => {
        showSuccessToast("Task deleted.");
        setDeleteOpen(false);
        // The record this page renders is gone — go back where we came from
        // rather than leave a 404 on screen.
        router.push(backHref);
      },
      onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to delete")),
    });
  };

  const edit = useIssueEditMode(issue);
  const canUpdate = useCan(PERMISSIONS.ISSUE_UPDATE);

  return (
    // The tenant shell pads every page; this frame runs edge to edge so the
    // header and the panel band span the full content width, as on truck/driver.
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      {/* Figma 3260:71772 titles the bar with the section, not the task: the
          task's own name leads the rail card, so it is not repeated here. */}
      <IssueDetailPageHeader
        name="Issues"
        backHref={backHref}
        issueUuid={issueUuid}
        isEditing={edit.isEditing}
        onStartEdit={issue && canUpdate ? edit.startEditing : undefined}
        onCancelEdit={edit.cancelEditing}
        onSaveEdit={() => void edit.submitEdit()}
        isSaving={edit.isSaving}
        menuSlot={
          issue ? (
            <>
              <Can permission={PERMISSIONS.ISSUE_UPDATE}>
                <DropdownMenuItem disabled={archiveMutation.isPending} onSelect={handleArchive}>
                  {issue.is_archived ? "Unarchive task" : "Archive task"}
                </DropdownMenuItem>
              </Can>
              <Can permission={PERMISSIONS.ISSUE_DELETE}>
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                  Delete task
                </DropdownMenuItem>
              </Can>
            </>
          ) : null
        }
      />

      {isError ? (
        <div className="flex h-64 items-center justify-center text-label-secondary">
          Task not found.
        </div>
      ) : isLoading || !issue ? (
        <div className="p-4">
          <DetailSkeleton rows={8} />
        </div>
      ) : (
        <IssueDetailColumns issue={issue} edit={edit} />
      )}

      <ConfirmDialog
        open={edit.confirmClearPinOpen}
        onOpenChange={edit.setConfirmClearPinOpen}
        title="Clear the issue location?"
        description="Repair-shop search needs a pin — without one it stays disabled until someone sets the location again."
        confirmLabel="Clear location"
        pendingLabel="Clearing…"
        isPending={edit.isSaving}
        onConfirm={edit.confirmClearPin}
      />

      {/* Mounted at view level, NOT inside the header's DropdownMenuContent —
          that content unmounts its children on close and would tear the dialog
          down with it the moment the menu item is picked. */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this task?"
        description={`This permanently removes ${taskNumber}. This action cannot be undone.`}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}

interface IssueDetailColumnsProps {
  issue: IssueRead;
  edit: IssueEditMode;
}

/**
 * The three-column band. A child component rather than inline JSX because the
 * shop-hunt state hook takes a LOADED issue, and hooks cannot be conditional
 * on the query having resolved.
 */
function IssueDetailColumns({ issue, edit }: IssueDetailColumnsProps) {
  const shops = useIssueShopsState(issue, edit.form, edit.isEditing);

  return (
    <IssueShopsProvider value={shops}>
      {/* Panels separated by 4px `bg-surface-secondary` gutters; the 4px band
          under the header is this row's own `pt-1` on that background. Each
          card paints its own `bg-surface`, so the gutters are simply the gaps. */}
      <div className="flex flex-col gap-1 bg-surface-secondary pt-1 xl:flex-row">
        <main className="flex min-w-0 flex-1 flex-col gap-1">
          {/* The one map — draws the issue's pin (the draft while editing) and
              the open search's shop markers together. */}
          <IssueLocationSection />

          {/* Same card frame in both modes, so pressing Edit does not shift
              the task lines down the page. */}
          {edit.isEditing ? (
            <IssueEditTaskSection form={edit.form} />
          ) : (
            <IssueDescriptionSection issue={issue} />
          )}

          {/* Interactive in both modes — sub-tasks are child records with
              their own endpoints, so nothing here rides on Save. */}
          <IssueTasksSection issueUuid={issue.uuid} tasks={issue.tasks ?? []} />
        </main>

        <IssueShopsPanel />

        {/* Each rail block paints its own `bg-surface`; the row's background
            shows through the `gap-1` gutter between them. */}
        <aside className="flex w-full shrink-0 flex-col gap-1 xl:w-[412px]">
          {edit.isEditing ? (
            <IssueEditSidebar form={edit.form} issue={issue} />
          ) : (
            <IssueDetailSidebar issue={issue} />
          )}
          <IssueShopActivity />
        </aside>
      </div>
    </IssueShopsProvider>
  );
}
