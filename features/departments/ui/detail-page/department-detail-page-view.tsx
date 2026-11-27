"use client";

import { useMemo, useState, type ReactNode } from "react";

import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  ScopedLink,
  showErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DetailPageHeader } from "@/shared/ui/detail-page-header";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { IconEdit02, IconTrash01 } from "@/shared/ui/icons";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";

import { useDepartmentDetailQuery } from "../../hooks/use-department-detail-query";
import { useDeleteDepartmentMutation } from "../../hooks/use-department-mutations";
import { DepartmentProvider } from "../department-context";
import { DepartmentFormDrawer } from "../department-form-drawer";
import { DepartmentDetailsRail } from "./department-details-rail";
import { DepartmentMembersCard } from "./department-members-card";

/**
 * The task board showing the department's queue: its cards nobody has taken
 * (handoff 24 — with auto-assign off, that is where its tasks wait).
 */
function departmentQueueHref(departmentUuid: string): string {
  const query = new URLSearchParams({ department: departmentUuid, assignee: "unassigned" });
  return "/task-board?" + query.toString();
}

export interface DepartmentDetailPageViewProps {
  departmentUuid: string;
  /** Back-arrow target: the `?from=` origin, or the departments list. */
  backHref: string;
  /**
   * The "Teams" card, rendered above Members — injected by the route from
   * `widgets/department-teams` (a feature may not import a widget, and the card
   * composes another feature). It reads the department via `useDepartmentContext`.
   */
  teamsSlot?: ReactNode;
  /**
   * General → Department's page: the same page to look at — no edit / delete
   * in the bar and no member removal. The route hands a read-only teams slot too.
   */
  readOnly?: boolean;
}

/**
 * Department detail page (Figma 4309:81895) — the full page that replaced the
 * departments drawer: a 54px bar with back / edit / delete, the Teams and
 * Members cards in the main column, the read-only facts in a 412px rail.
 * Editing opens the same drawer that creates a department.
 */
export function DepartmentDetailPageView({
  departmentUuid,
  backHref,
  teamsSlot,
  readOnly = false,
}: DepartmentDetailPageViewProps) {
  const router = useScopedRouter();
  const { data: department, isLoading, isError } = useDepartmentDetailQuery(departmentUuid);
  const deleteMutation = useDeleteDepartmentMutation();

  const canUpdate = useCan(PERMISSIONS.DEPARTMENT_UPDATE) && !readOnly;
  const canDelete = useCan(PERMISSIONS.DEPARTMENT_DELETE) && !readOnly;
  const canReadTasks = useCan(PERMISSIONS.TASK_READ);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useBreadcrumbLabel(departmentUuid, department?.name ?? null);

  // The detail read lists the department's teams that cover a selected company;
  // its tally is the fallback when the list is left out.
  const teamsCount = department ? (department.teams?.length ?? department.team_count) : undefined;

  const contextValue = useMemo(
    () => (department ? { uuid: department.uuid, name: department.name } : null),
    [department],
  );

  const handleConfirmDelete = () => {
    deleteMutation.mutate(departmentUuid, {
      onSuccess: () => {
        showSuccessToast("Department deleted.");
        setDeleteOpen(false);
        // The record this page renders is gone — go back where we came from.
        router.push(backHref);
      },
      onError: (error) => showErrorToast(getErrorMessage(error)),
    });
  };

  return (
    // Edge to edge inside the Administration shell's content pane, which owns the
    // scroll — same as the role pages under Users.
    <div className="flex min-h-0 flex-1 flex-col">
      <DetailPageHeader title={department?.name ?? "Department"} backHref={backHref}>
        {department && canReadTasks ? (
          <Button asChild variant="outline" className="h-9 rounded-[10px] border-line px-3">
            <ScopedLink href={departmentQueueHref(department.uuid)}>Department queue</ScopedLink>
          </Button>
        ) : null}
        {department && canUpdate ? (
          <Button
            variant="outline"
            className="h-9 w-10 cursor-pointer rounded-[10px] border-line p-0"
            aria-label="Edit department"
            onClick={() => setEditOpen(true)}
          >
            <IconEdit02 className="size-4" aria-hidden="true" />
          </Button>
        ) : null}
        {department && canDelete ? (
          <Button
            variant="outline"
            className="h-9 w-10 cursor-pointer rounded-[10px] border-line p-0 hover:text-status-red"
            aria-label="Delete department"
            onClick={() => setDeleteOpen(true)}
          >
            <IconTrash01 className="size-4" aria-hidden="true" />
          </Button>
        ) : null}
      </DetailPageHeader>

      {isError ? (
        <div className="flex h-64 items-center justify-center text-label-secondary">
          Department not found.
        </div>
      ) : isLoading || !department || !contextValue ? (
        <div className="p-4">
          <DetailSkeleton rows={8} />
        </div>
      ) : (
        <DepartmentProvider value={contextValue}>
          {/* Panels separated by 4px `surface-secondary` gutters; each card paints
              its own `bg-surface`, so the gutters are simply the gaps. `min-w-0` on
              the main column lets the grids scroll inside their own frames. */}
          <div className="flex flex-1 flex-col gap-1 bg-surface-secondary pt-1 xl:flex-row">
            <main className="flex min-w-0 flex-1 flex-col gap-1">
              {teamsSlot}
              <DepartmentMembersCard department={department} readOnly={readOnly} />
            </main>
            <DepartmentDetailsRail department={department} teamsCount={teamsCount} />
          </div>

          {canUpdate ? (
            <DepartmentFormDrawer
              open={editOpen}
              onOpenChange={setEditOpen}
              department={department}
            />
          ) : null}
        </DepartmentProvider>
      )}

      {canDelete ? (
        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title="Delete this department?"
          description={
            <>
              This removes <span className="font-medium text-foreground">{department?.name}</span>.
              Users keep their roles; only the grouping is removed. This action cannot be undone.
            </>
          }
          pendingLabel="Deleting…"
          isPending={deleteMutation.isPending}
          onConfirm={handleConfirmDelete}
        />
      ) : null}
    </div>
  );
}
