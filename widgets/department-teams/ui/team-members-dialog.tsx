"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { departmentKeys, useInfiniteDepartmentMemberDirectoryQuery } from "@/features/departments";
import { useSyncTeamMembersMutation, type TeamRead } from "@/features/teams";
import { useScopeKey } from "@/shared/tenancy";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  EntitySelect,
  FloatingLabel,
  FormModal,
  GridRowIconButton,
  GridTable,
  SearchField,
  floatingFieldFloatedPadding,
  floatingFieldMultiClassName,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  showApiErrorToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { IconEdit02, IconTrash01 } from "@/shared/ui/icons";

export interface TeamMembersDialogProps {
  /** The team whose roster is open; `null` keeps the dialog closed. */
  team: TeamRead | null;
  onOpenChange: (open: boolean) => void;
  /** Opens the team's edit form (name, active, notes) — the pencil button. */
  onEditTeam: (team: TeamRead) => void;
}

/**
 * A team's roster (Figma 4334:86142 "Team inner"): add people from the picker
 * at the top, find / remove them in the table below — one at a time with the
 * row's trash, several at once with the checkboxes and the toolbar's.
 *
 * The rows come from the company member directory filtered by `teams.uuid`
 * (BAC-428), not from the team read: a `TeamMemberRead` is a bare uuid + name,
 * and the table shows role and email. Removal is immediate (each behind a
 * confirm); "Save" commits the people picked in "Add members".
 */
export function TeamMembersDialog({ team, onOpenChange, onEditTeam }: TeamMembersDialogProps) {
  const open = team !== null;
  const teamUuid = team?.uuid ?? null;

  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  // Teams reuse the department permission family — there is no `team:*`.
  const canUpdate = useCan(PERMISSIONS.DEPARTMENT_UPDATE);
  const syncMutation = useSyncTeamMembersMutation();

  // A member is added only from the companies the team covers — someone with
  // no access to any of them could never work its rows. A team covering none
  // (or none the viewer can see) keeps the whole directory.
  const memberParams = useMemo(() => {
    const companyUuids = (team?.companies ?? []).map((company) => company.uuid);
    return companyUuids.length > 0 ? { companyUuids } : undefined;
  }, [team?.companies]);

  const directoryFilters = useMemo(
    () => (teamUuid ? JSON.stringify({ "teams.uuid": { $eq: teamUuid } }) : undefined),
    [teamUuid],
  );
  const {
    rows: members,
    isLoading,
    isError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteDepartmentMemberDirectoryQuery({ filters: directoryFilters, enabled: open });

  // A roster is small and the table has no pager — drain the remaining pages.
  useEffect(() => {
    if (open && hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [open, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const [search, setSearch] = useState("");
  const [pendingAdd, setPendingAdd] = useState<string[]>([]);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [removeTarget, setRemoveTarget] = useState<readonly string[] | null>(null);

  // A fresh team starts from a clean slate.
  useEffect(() => {
    setSearch("");
    setPendingAdd([]);
    setSelected(new Set());
    setRemoveTarget(null);
  }, [teamUuid]);

  // Parked while closed (`enabled`), but a cached page may still be there — a
  // closed dialog shows nothing.
  const roster = useMemo(() => (open ? members : []), [open, members]);
  const memberUuids = useMemo(() => new Set(roster.map((member) => member.uuid)), [roster]);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return roster;
    return roster.filter((member) =>
      [member.full_name, member.email, member.role?.name].some((value) =>
        value?.toLowerCase().includes(needle),
      ),
    );
  }, [roster, search]);

  const visibleSelected = rows.filter((member) => selected.has(member.uuid));
  const allVisibleSelected = rows.length > 0 && visibleSelected.length === rows.length;

  const toggleRow = (uuid: string, checked: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(uuid);
      else next.delete(uuid);
      return next;
    });

  const toggleAllVisible = (checked: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      for (const member of rows) {
        if (checked) next.add(member.uuid);
        else next.delete(member.uuid);
      }
      return next;
    });

  /** The directory read lives in another feature's cache — refresh it by hand. */
  const refreshRoster = () =>
    void queryClient.invalidateQueries({ queryKey: departmentKeys.memberDirectories(scopeKey) });

  const handleConfirmRemove = () => {
    if (!teamUuid || !removeTarget) return;
    const remove = removeTarget;
    syncMutation.mutate(
      { uuid: teamUuid, add: [], remove },
      {
        onSuccess: () => {
          setSelected((current) => {
            const next = new Set(current);
            for (const uuid of remove) next.delete(uuid);
            return next;
          });
          setRemoveTarget(null);
          refreshRoster();
        },
        onError: (error) => showApiErrorToast(error, "The member could not be removed."),
      },
    );
  };

  // People already on the team are not "added" again.
  const newMembers = pendingAdd.filter((uuid) => !memberUuids.has(uuid));

  const handleSave = () => {
    if (!teamUuid || newMembers.length === 0) return;
    syncMutation.mutate(
      { uuid: teamUuid, add: newMembers, remove: [] },
      {
        onSuccess: () => {
          setPendingAdd([]);
          refreshRoster();
        },
        // "user_uuids have no access to any of the team's companies: […]" — the
        // picker keeps its picks so the user can drop the named ones.
        onError: (error) => showApiErrorToast(error, "The members could not be added."),
      },
    );
  };

  const removeNames = (removeTarget ?? [])
    .map((uuid) => roster.find((member) => member.uuid === uuid)?.full_name?.trim())
    .filter(Boolean);
  const columnCount = canUpdate ? 5 : 3;

  return (
    <>
      <FormModal
        open={open}
        onOpenChange={onOpenChange}
        size="lg"
        title={team?.name ?? "Team"}
        titleAddon={
          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 px-1.5 text-xs font-medium tabular-nums text-primary">
            {isLoading ? "…" : roster.length}
          </span>
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              className="h-9 w-20 cursor-pointer rounded-xl border-line"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            {canUpdate ? (
              <Button
                type="button"
                className="h-9 w-20 cursor-pointer rounded-xl"
                disabled={newMembers.length === 0 || syncMutation.isPending}
                onClick={handleSave}
              >
                {syncMutation.isPending && newMembers.length > 0 ? "Saving…" : "Save"}
              </Button>
            ) : null}
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {canUpdate ? (
            <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface-secondary p-3">
              <h3 className="text-base/5 font-semibold text-label">Add members</h3>
              <div className="group relative">
                <FloatingLabel floated={pendingAdd.length > 0} standalone>
                  Members
                </FloatingLabel>
                <EntitySelect
                  entityType="user"
                  multiple
                  params={memberParams}
                  value={pendingAdd}
                  onChange={setPendingAdd}
                  placeholder=""
                  className={cn(
                    floatingFieldMultiClassName,
                    pendingAdd.length > 0
                      ? floatingFieldFloatedPadding
                      : "group-focus-within:pt-[22px] group-focus-within:pb-2",
                  )}
                />
              </div>
            </section>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="Search..."
              aria-label="Search team members"
              className="w-[220px]"
            />
            {canUpdate && team ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="size-9 cursor-pointer rounded-[10px] border-line p-0"
                  aria-label="Edit team"
                  onClick={() => onEditTeam(team)}
                >
                  <IconEdit02 className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="size-9 cursor-pointer rounded-[10px] border-line p-0 hover:text-status-red"
                  aria-label="Remove selected members"
                  disabled={visibleSelected.length === 0}
                  onClick={() => setRemoveTarget(visibleSelected.map((member) => member.uuid))}
                >
                  <IconTrash01 className="size-4" aria-hidden="true" />
                </Button>
              </>
            ) : null}
          </div>

          <GridTable minWidth="min-w-[640px]">
            <TableHeader className="bg-surface-secondary">
              <TableRow className="border-line hover:bg-transparent">
                {canUpdate ? (
                  <TableHead className={cn(gridTableHeadCellClass, "w-10 px-0 text-center")}>
                    <Checkbox
                      checked={allVisibleSelected}
                      onCheckedChange={(checked) => toggleAllVisible(checked === true)}
                      disabled={rows.length === 0}
                      aria-label="Select all members"
                    />
                  </TableHead>
                ) : null}
                <TableHead className={cn(gridTableHeadCellClass, "w-[170px]")}>Name</TableHead>
                <TableHead className={cn(gridTableHeadCellClass, "w-[160px]")}>Role</TableHead>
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
                        : "No one is on this team yet."}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((member) => (
                  <TableRow key={member.uuid} className="border-line hover:bg-transparent">
                    {canUpdate ? (
                      <TableCell className="h-10 px-0 py-0 text-center">
                        <Checkbox
                          checked={selected.has(member.uuid)}
                          onCheckedChange={(checked) => toggleRow(member.uuid, checked === true)}
                          aria-label={`Select ${member.full_name?.trim() || "member"}`}
                        />
                      </TableCell>
                    ) : null}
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
                          label="Remove from team"
                          destructive
                          onClick={() => setRemoveTarget([member.uuid])}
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
        </div>
      </FormModal>

      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(value) => {
          if (!value) setRemoveTarget(null);
        }}
        title={
          (removeTarget?.length ?? 0) > 1
            ? `Remove ${removeTarget?.length} people from this team?`
            : "Remove from this team?"
        }
        description={
          <>
            <span className="font-medium text-foreground">
              {removeNames.length > 0 ? removeNames.join(", ") : "The selected people"}
            </span>{" "}
            {(removeTarget?.length ?? 0) > 1 ? "leave" : "leaves"}{" "}
            <span className="font-medium text-foreground">{team?.name}</span>. They keep their role
            and their department; drivers and loads the team manages are not affected.
          </>
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={syncMutation.isPending}
        onConfirm={handleConfirmRemove}
      />
    </>
  );
}
