"use client";

import { useState } from "react";

import { useDepartmentContext } from "@/features/departments";
import { TeamFormDialog, useDeleteTeamMutation, useDepartmentTeamsQuery } from "@/features/teams";
import type { TeamRead } from "@/features/teams";
import { TeamAvatarGroup } from "@/entities/team";
import { useMe } from "@/entities/user";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  CompanyBadge,
  ConfirmDialog,
  GridRowIconButton,
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { IconEdit02, IconPlus, IconTrash01 } from "@/shared/ui/icons";

import { TeamMembersDialog } from "./team-members-dialog";

/** Company chips drawn by name in a team row; the rest fold into "+N". */
const MAX_TEAM_COMPANIES = 2;

export interface DepartmentTeamsSectionProps {
  /**
   * General → Department's page: the list only — no "Add team", no edit /
   * delete, and a row does not open the roster (it edits membership).
   */
  readOnly?: boolean;
}

/**
 * The "Teams" card of a department's page (Figma 4309:81896, BAC-383): the
 * department's teams — No / Name / Lead / Members (count + avatar group) / Companies
 * (the covered companies, only when the organization has several) /
 * Description — with add / edit / delete. A row opens the team's roster. A team is created
 * INTO the department it is listed under, which is why teams have no page of
 * their own. Composes `features/departments` (the page context) and
 * `features/teams` (list, form, mutations), hence the widgets layer.
 */
export function DepartmentTeamsSection({ readOnly = false }: DepartmentTeamsSectionProps = {}) {
  const department = useDepartmentContext();
  const { data: teams, isLoading, isError } = useDepartmentTeamsQuery(department.uuid);
  const deleteMutation = useDeleteTeamMutation();

  // Teams reuse the department permission family — there is no `team:*`.
  const canCreate = useCan(PERMISSIONS.DEPARTMENT_CREATE) && !readOnly;
  const canUpdate = useCan(PERMISSIONS.DEPARTMENT_UPDATE) && !readOnly;
  const canDelete = useCan(PERMISSIONS.DEPARTMENT_DELETE) && !readOnly;
  const hasActions = canUpdate || canDelete;
  // One company in the organization: every team covers it — the column says nothing.
  const showCompanies = useMe().companies.length > 1;

  // `undefined` = form closed, `null` = create, uuid = edit.
  const [formTarget, setFormTarget] = useState<string | null | undefined>(undefined);
  const [rosterTeamUuid, setRosterTeamUuid] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TeamRead | null>(null);

  // Resolved from the live list, so the roster's title follows a rename.
  const rosterTeam = (teams ?? []).find((team) => team.uuid === rosterTeamUuid) ?? null;

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const { uuid } = deleteTarget;
    deleteMutation.mutate(uuid, {
      onSuccess: () => {
        showSuccessToast("Team deleted.");
        setDeleteTarget(null);
        setRosterTeamUuid((current) => (current === uuid ? null : current));
      },
      onError: (err) => showApiErrorToast(err, "The team could not be deleted."),
    });
  };

  const columnCount = 5 + (showCompanies ? 1 : 0) + (hasActions ? 1 : 0);
  const rows = teams ?? [];

  return (
    <section className="flex flex-col gap-3 bg-surface p-4">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-lg/6 font-semibold text-label">Teams</h2>
        {canCreate ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 cursor-pointer gap-1.5 rounded-[10px] border-line px-4 text-primary hover:text-primary"
            onClick={() => setFormTarget(null)}
          >
            <IconPlus className="size-4" aria-hidden="true" />
            Add team
          </Button>
        ) : null}
      </div>

      <GridTable minWidth="min-w-[800px]">
        <TableHeader className="bg-surface-secondary">
          <TableRow className="border-line hover:bg-transparent">
            <TableHead className={cn(gridTableHeadCellClass, "w-12 text-center")}>No</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[180px]")}>Name</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[160px]")}>Lead</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[200px]")}>Members</TableHead>
            {showCompanies ? (
              <TableHead className={cn(gridTableHeadCellClass, "w-[220px]")}>Companies</TableHead>
            ) : null}
            <TableHead className={gridTableHeadCellClass}>Description</TableHead>
            {hasActions ? (
              <TableHead className={cn(gridTableHeadCellClass, "w-[100px]")}>Actions</TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 2 }, (_, index) => (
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
                {isError ? "Teams could not be loaded." : "No teams in this department yet."}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((team, index) => (
              <TableRow
                key={team.uuid}
                className={cn(
                  "border-line",
                  readOnly
                    ? "hover:bg-transparent"
                    : "cursor-pointer hover:bg-surface-secondary/60",
                )}
                onClick={readOnly ? undefined : () => setRosterTeamUuid(team.uuid)}
              >
                <TableCell className={cn(gridTableBodyCellClass, "text-center tabular-nums")}>
                  {index + 1}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate">{team.name}</span>
                    {!team.is_active ? (
                      <span className="shrink-0 rounded-full bg-surface-secondary px-2 text-xs/[18px] font-medium text-label-secondary">
                        Inactive
                      </span>
                    ) : null}
                  </span>
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  <span className="block truncate">{team.lead?.full_name?.trim() || "—"}</span>
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  <span className="flex items-center gap-2">
                    <span className="w-4 shrink-0 tabular-nums">{team.members_count ?? 0}</span>
                    <TeamAvatarGroup team={team} size="sm" max={5} />
                  </span>
                </TableCell>
                {showCompanies ? (
                  <TableCell className={gridTableBodyCellClass}>
                    {/* Accessible ones only — a team may also cover companies the viewer cannot see. */}
                    <TeamCompanies companies={team.companies ?? []} />
                  </TableCell>
                ) : null}
                <TableCell className={gridTableBodyCellClass}>
                  <span className="block truncate">{team.description?.trim() || "—"}</span>
                </TableCell>
                {hasActions ? (
                  <TableCell className="h-10 px-4 py-0">
                    {/* The row opens the roster; its buttons must not. */}
                    <span
                      className="flex items-center gap-2"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {canUpdate ? (
                        <GridRowIconButton
                          label={`Edit team ${team.name}`}
                          onClick={() => setFormTarget(team.uuid)}
                        >
                          <IconEdit02 aria-hidden="true" />
                        </GridRowIconButton>
                      ) : null}
                      {canDelete ? (
                        <GridRowIconButton
                          label={`Delete team ${team.name}`}
                          destructive
                          onClick={() => setDeleteTarget(team)}
                        >
                          <IconTrash01 aria-hidden="true" />
                        </GridRowIconButton>
                      ) : null}
                    </span>
                  </TableCell>
                ) : null}
              </TableRow>
            ))
          )}
        </TableBody>
      </GridTable>

      {readOnly ? null : (
        <>
          <TeamMembersDialog
            team={rosterTeam}
            onOpenChange={(open) => {
              if (!open) setRosterTeamUuid(null);
            }}
            onEditTeam={(team) => setFormTarget(team.uuid)}
          />

          <TeamFormDialog
            open={formTarget !== undefined}
            onOpenChange={(open) => {
              if (!open) setFormTarget(undefined);
            }}
            teamUuid={formTarget ?? null}
            department={department}
          />

          <ConfirmDialog
            open={deleteTarget !== null}
            onOpenChange={(open) => {
              if (!open) setDeleteTarget(null);
            }}
            title="Delete this team?"
            description={
              <>
                This removes{" "}
                <span className="font-medium text-foreground">{deleteTarget?.name}</span>. Drivers
                and loads it manages are left without a dispatcher; people keep their roles and
                departments. This action cannot be undone.
              </>
            }
            pendingLabel="Deleting…"
            isPending={deleteMutation.isPending}
            onConfirm={handleConfirmDelete}
          />
        </>
      )}
    </section>
  );
}

/** A team's covered companies: the first two as badges (logo + name), the rest as "+N" with their names on hover. */
function TeamCompanies({ companies }: { companies: NonNullable<TeamRead["companies"]> }) {
  if (companies.length === 0) return <span className="text-label-secondary">—</span>;
  const shown = companies.slice(0, MAX_TEAM_COMPANIES);
  const hidden = companies.slice(MAX_TEAM_COMPANIES);
  return (
    <span className="flex min-w-0 items-center gap-2">
      {shown.map((company) => (
        <CompanyBadge key={company.uuid} company={company} className="min-w-0 shrink" />
      ))}
      {hidden.length > 0 ? (
        <span
          className="shrink-0 rounded-full bg-surface-secondary px-2 text-xs/[18px] font-medium text-label-secondary"
          title={hidden.map((company) => company.name).join(", ")}
        >
          +{hidden.length}
        </span>
      ) : null}
    </span>
  );
}
