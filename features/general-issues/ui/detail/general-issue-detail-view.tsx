"use client";

import { useState } from "react";

import { GeneralIssueFormDrawer } from "@/features/general-issues/ui/create-general-issue-form";
import type { GeneralIssueRead } from "@/shared/api/generated/models";
import { useBreadcrumbLabel } from "@/shared/hooks";
import {
  ConfirmDialog,
  DetailFactStrip,
  DetailPageHeader,
  showErrorToast,
  showSuccessToast,
  type DetailFact,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { IconArrowNarrowLeft, IconEdit02, IconTrash01 } from "@/shared/ui/icons";
import { getErrorMessage } from "@/shared/lib/errors";
import { Can, PERMISSIONS } from "@/shared/rbac";

import { useDeleteGeneralIssueMutation, useGeneralIssueDetailQuery } from "../../hooks";
import { formatGeneralIssueDate } from "../../lib/format";
import { getGeneralIssuePriorityLabel, getGeneralIssueStatusLabel } from "../../model";
import { GeneralIssueTasksTable } from "./general-issue-tasks-table";

const dash = (v: string | null | undefined) => (v && v.trim() !== "" ? v : "—");

function issueFacts(data: GeneralIssueRead): DetailFact[] {
  return [
    { label: "Status", value: getGeneralIssueStatusLabel(data.status) },
    {
      label: "Priority",
      value: data.priority ? getGeneralIssuePriorityLabel(data.priority) : "—",
    },
    { label: "Assigned Department", value: dash(data.assigned_department?.name) },
    { label: "Assignee", value: dash(data.assignee?.full_name) },
    { label: "Created At", value: formatGeneralIssueDate(data.created_at) },
    { label: "Updated At", value: formatGeneralIssueDate(data.updated_at) },
    { label: "Resolved At", value: formatGeneralIssueDate(data.resolved_at) },
    { label: "Closed At", value: formatGeneralIssueDate(data.closed_at) },
  ];
}

export interface GeneralIssueDetailViewProps {
  uuid: string;
  /** Back navigation (header arrow + error state). */
  onBack: () => void;
  /** Navigate away after a successful delete. */
  onDeleted: () => void;
}

/**
 * General issue detail page (Figma 3377:75268): the 54px header, a facts
 * strip + description strip band, then the tasks table with its Table ⇄
 * Kanban switch. Runs edge to edge inside the tenant shell like the other
 * design-refresh detail pages; every block is a `bg-surface` section under a
 * `line` rule, not a card on a gutter.
 */
export function GeneralIssueDetailView({ uuid, onBack, onDeleted }: GeneralIssueDetailViewProps) {
  const { data, isLoading, isError } = useGeneralIssueDetailQuery(uuid);
  const deleteMutation = useDeleteGeneralIssueMutation();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useBreadcrumbLabel(uuid, data?.title || (data ? "Issue" : undefined));

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(uuid);
      showSuccessToast("Issue deleted.");
      setDeleteOpen(false);
      onDeleted();
    } catch (err: unknown) {
      showErrorToast(getErrorMessage(err));
    }
  };

  return (
    // The tenant shell pads every page; this frame runs edge to edge so the
    // header and the section rules span the full content width.
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <DetailPageHeader title={data?.title?.trim() || "Issue"} onBack={onBack}>
        {data ? (
          <>
            <Can permission={PERMISSIONS.GENERAL_ISSUE_UPDATE}>
              <Button variant="outline" className="h-9 px-3" onClick={() => setEditOpen(true)}>
                <IconEdit02 className="size-4" aria-hidden="true" />
                Edit
              </Button>
            </Can>
            <Can permission={PERMISSIONS.GENERAL_ISSUE_DELETE}>
              <Button
                variant="outline"
                className="size-9 p-0"
                aria-label="Delete issue"
                onClick={() => setDeleteOpen(true)}
              >
                <IconTrash01 className="size-4" aria-hidden="true" />
              </Button>
            </Can>
          </>
        ) : null}
      </DetailPageHeader>

      {isError ? (
        <div className="flex flex-col items-start gap-3 px-4 py-8">
          <p className="text-sm text-label-secondary">This issue could not be loaded.</p>
          <Button variant="outline" onClick={onBack}>
            <IconArrowNarrowLeft className="size-4" aria-hidden="true" /> Back to issues
          </Button>
        </div>
      ) : isLoading || !data ? (
        <div className="p-4">
          <DetailSkeleton rows={6} />
        </div>
      ) : (
        <>
          {/* The record's facts, then its description — two "Tapcard" strips
              in one band under the header (Figma 3377:75284). */}
          <section className="flex flex-col gap-2 border-b border-line bg-surface px-4 py-3">
            <DetailFactStrip items={issueFacts(data)} />
            <DetailFactStrip
              mode="wrap"
              items={[{ label: "Description", value: dash(data.description) }]}
            />
          </section>

          <section className="flex min-h-0 flex-1 flex-col bg-surface px-4 pb-4">
            <GeneralIssueTasksTable issueUuid={uuid} companyUuid={data.company?.uuid ?? null} />
          </section>

          <GeneralIssueFormDrawer
            open={editOpen}
            onOpenChange={setEditOpen}
            mode="edit"
            issue={data}
          />
        </>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this issue?"
        description="This permanently removes the issue and its tasks. This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
