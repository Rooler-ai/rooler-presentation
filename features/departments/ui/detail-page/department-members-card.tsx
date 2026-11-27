"use client";

import { useMemo, useState } from "react";

import {
  ConfirmDialog,
  GridRowIconButton,
  GridTable,
  SearchField,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  showErrorToast,
} from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { IconTrash01 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useDepartmentMembersQuery } from "../../hooks/use-department-members-query";
import { useUpdateDepartmentMutation } from "../../hooks/use-department-mutations";
import type { DepartmentDetailRead, DepartmentMemberRead } from "../../model/types";

export interface DepartmentMembersCardProps {
  department: DepartmentDetailRead;
  /** No remove action (General → Department's page). */
  readOnly?: boolean;
}

/**
 * The department's people (Figma 4378:57786): No / Name / Role / Email and a
 * remove action, under a search box that filters the loaded roster.
 *
 * Membership is a RULE, not a list — holders of the department's roles, plus the
 * include list, minus the exclude list — so "remove" cannot delete a row. It
 * drops the person from the include list and adds them to the exclude list,
 * which is the one edit that takes them out whichever way they got in. The
 * confirm says so, because it outlives a later role change.
 */
export function DepartmentMembersCard({
  department,
  readOnly = false,
}: DepartmentMembersCardProps) {
  const { data: members, isLoading, isError } = useDepartmentMembersQuery(department.uuid);
  const updateMutation = useUpdateDepartmentMutation();
  const canUpdate = useCan(PERMISSIONS.DEPARTMENT_UPDATE) && !readOnly;

  const [search, setSearch] = useState("");
  const [removeTarget, setRemoveTarget] = useState<DepartmentMemberRead | null>(null);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const all = members ?? [];
    if (!needle) return all;
    return all.filter((member) =>
      [member.full_name, member.email, member.role?.name].some((value) =>
        value?.toLowerCase().includes(needle),
      ),
    );
  }, [members, search]);

  const handleConfirmRemove = () => {
    if (!removeTarget) return;
    const { uuid } = removeTarget;
    const included = (department.included_members ?? []).map((member) => member.uuid);
    const excluded = (department.excluded_members ?? []).map((member) => member.uuid);
    updateMutation.mutate(
      {
        uuid: department.uuid,
        data: {
          include_user_uuids: included.filter((id) => id !== uuid),
          exclude_user_uuids: excluded.includes(uuid) ? excluded : [...excluded, uuid],
        },
      },
      {
        // Silent on success: the row leaves the table.
        onSuccess: () => setRemoveTarget(null),
        onError: (error) => showErrorToast(getErrorMessage(error)),
      },
    );
  };

  const columnCount = canUpdate ? 5 : 4;

  return (
    <section className="flex flex-col gap-3 bg-surface p-4">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-lg/6 font-semibold text-label">Members</h2>
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search..."
          aria-label="Search members"
          className="w-[220px]"
        />
      </div>

      <GridTable minWidth="min-w-[640px]">
        <TableHeader className="bg-surface-secondary">
          <TableRow className="border-line hover:bg-transparent">
            <TableHead className={cn(gridTableHeadCellClass, "w-12 text-center")}>No</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[180px]")}>Name</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[200px]")}>Role</TableHead>
            <TableHead className={gridTableHeadCellClass}>Email</TableHead>
            {canUpdate ? (
              <TableHead className={cn(gridTableHeadCellClass, "w-[90px]")}>Actions</TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 4 }, (_, index) => (
              <TableRow key={index} className="border-line hover:bg-transparent">
                <TableCell colSpan={columnCount} className="h-10 px-4 py-0">
                  <Skeleton className="h-3 w-2/3 rounded-sm" />
                </TableCell>
              </TableRow>
            ))
          ) : rows.length === 0 ? (
            <TableRow className="border-line hover:bg-transparent">
              <TableCell
                colSpan={columnCount}
                className="h-10 px-4 py-0 text-center text-sm/5 text-label-secondary"
              >
                {isError
                  ? "Members could not be loaded."
                  : search.trim()
                    ? "No members match the search."
                    : "No members in this department yet."}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((member, index) => (
              <TableRow key={member.uuid} className="border-line hover:bg-transparent">
                <TableCell className={cn(gridTableBodyCellClass, "text-center tabular-nums")}>
                  {index + 1}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  <span className="block truncate">{member.full_name?.trim() || "—"}</span>
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  <span className="block truncate">{member.role?.name || "—"}</span>
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  <span className="block truncate">{member.email || "—"}</span>
                </TableCell>
                {canUpdate ? (
                  <TableCell className="h-10 px-4 py-0">
                    <GridRowIconButton
                      label="Remove from department"
                      destructive
                      onClick={() => setRemoveTarget(member)}
                    >
                      <IconTrash01 aria-hidden="true" />
                    </GridRowIconButton>
                  </TableCell>
                ) : null}
              </TableRow>
            ))
          )}
        </TableBody>
      </GridTable>

      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove from this department?"
        description={
          <>
            <span className="font-medium text-foreground">
              {removeTarget?.full_name?.trim() || "This person"}
            </span>{" "}
            is added to the department&apos;s exclude list, so they stay out even if their role
            would bring them in. They keep their role and their teams; you can undo this in Edit
            department → Exclude members.
          </>
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={updateMutation.isPending}
        onConfirm={handleConfirmRemove}
      />
    </section>
  );
}
