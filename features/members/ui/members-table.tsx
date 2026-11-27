"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { Table as TanstackTable } from "@/shared/ui/data-grid-table";

import { memberEntityApi, useInfiniteMembersQuery } from "@/entities/member";
import { useMe, useSelectedCompanies } from "@/entities/user";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useCompanySelection, useSingleCompanyId } from "@/shared/tenancy";
import { useDebouncedValue } from "@/shared/hooks";
import { ConfirmDialog, SearchField, showApiErrorToast, toolbarIconButtonClass } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { TableSort } from "@/shared/ui/table-toolbar";

import { useSetMemberCompaniesMutation } from "../hooks/use-member-mutations";
import { companiesWithout } from "../lib/member-status";
import { membersInCompanies } from "../lib/members-in-companies";
import type { MemberRead } from "../model/types";
import { useMemberInvitationsRealtime } from "../realtime/use-member-invitations-realtime";
import { CompanyAccessDialog } from "./company-access-dialog";
import { getMemberColumns } from "./members-columns";

export interface MembersTableProps {
  /** Toolbar add-on after the settings button — the Users page puts "Invite members" here. */
  toolbarAction?: ReactNode;
}

/**
 * Administration › Users › Members: the organization's members over
 * `GET /core/users` on the list canon (querykit filters, name search, infinite
 * rows). Rows are EVERY active member whatever `?company=` says (doc 12 §2.5)
 * — the selection is the cache key, never a filter — so the toolbar says
 * "Organization members" and an "In selected companies" chip narrows by hand
 * when the selection names companies. The backend emits no `companies.*`
 * filter (triage M6: "under several companies filter client-side"), so the
 * chip is local state over the loaded rows' `companies[]`, not a `?filters=`
 * rule — a rule on an unknown field would be pruned. Rendered outside
 * `RequireSingleCompany`: a holding admin manages members under "All companies".
 */
export function MembersTable({ toolbarAction }: MembersTableProps = {}) {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "members",
    memberEntityApi.queryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const serverFilters = useMemo(
    () => rulesToFiltersParam(rules, queryConfig),
    [rules, queryConfig],
  );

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
  } = useInfiniteMembersQuery({ search, filters: serverFilters });

  // An accepted invitation adds a member — refresh without a reload.
  useMemberInvitationsRealtime();

  const { user: me } = useMe();
  const canReadRoles = useCan(PERMISSIONS.ROLE_READ);
  const canUpdateMember = useCan(PERMISSIONS.MEMBER_UPDATE);
  const canUpdateAccess = useCan(PERMISSIONS.COMPANY_ACCESS_UPDATE);

  // The selection, three ways: the one company (row action), its rows (chip
  // values), and whether it names companies at all (chip visibility).
  const selection = useCompanySelection();
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanies = useSelectedCompanies();
  const revokeCompany = useMemo(() => {
    if (!canUpdateAccess || selection.kind !== "companies" || !singleCompanyId) return null;
    const row = selectedCompanies.find((company) => company.uuid === singleCompanyId);
    return row ? { uuid: row.uuid, name: row.name } : null;
  }, [canUpdateAccess, selection.kind, singleCompanyId, selectedCompanies]);

  // Under `?company=a,b` the rows are still the whole organization; the chip
  // keeps only members who reach a selected company. Pointless under `all`
  // (every member reaches some company) — the chip hides there.
  const showSelectionChip = selection.kind === "companies";
  const [selectionChipOn, setSelectionChipOn] = useState(false);
  const visibleRows = useMemo(
    () =>
      showSelectionChip && selectionChipOn
        ? membersInCompanies(
            rows,
            selectedCompanies.map((company) => company.uuid),
          )
        : rows,
    [rows, showSelectionChip, selectionChipOn, selectedCompanies],
  );

  const setCompanies = useSetMemberCompaniesMutation();
  const [revokeTarget, setRevokeTarget] = useState<{
    member: MemberRead;
    company: { uuid: string; name: string };
  } | null>(null);

  const [accessTarget, setAccessTarget] = useState<MemberRead | null>(null);

  const handleConfirmRevoke = useCallback(() => {
    if (!revokeTarget) return;
    const { member, company } = revokeTarget;
    setCompanies.mutate(
      { userUuid: member.uuid, companyUuids: companiesWithout(member.companies, company.uuid) },
      {
        // The row's Companies chips show the result — no success toast.
        onSuccess: () => setRevokeTarget(null),
        onError: (err) => showApiErrorToast(err, "Access could not be revoked."),
      },
    );
  }, [revokeTarget, setCompanies]);

  const columns = useMemo(
    () =>
      getMemberColumns({
        canChangeRole: canUpdateMember && canReadRoles,
        meUuid: me?.uuid ?? null,
        revokeCompany,
        onRevoke: (member, company) => setRevokeTarget({ member, company }),
        canEditAccess: canUpdateAccess,
        onEditAccess: setAccessTarget,
      }),
    [canUpdateMember, canReadRoles, me?.uuid, revokeCompany, canUpdateAccess],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <DataGridTable
        tableId="members"
        title="Organization members"
        toolbarVariant="bar"
        autoHeight
        columns={columns}
        data={visibleRows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isError}
              error={error}
              fallback="Failed to load members"
              onRetry={() => void refetch()}
              isRetrying={isFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          </>
        }
        renderToolbarLeft={() => (
          <div className="flex items-center gap-2">
            <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
            {showSelectionChip ? (
              <Button
                type="button"
                variant={selectionChipOn ? "default" : "outline"}
                className="h-8 rounded-lg px-3 text-xs shadow-none"
                aria-pressed={selectionChipOn}
                onClick={() => setSelectionChipOn((on) => !on)}
              >
                In selected companies
              </Button>
            ) : null}
          </div>
        )}
        renderToolbarRight={(table: TanstackTable<MemberRead>) => (
          <>
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              // The backend searches first / last name only — not emails.
              placeholder="Search by name…"
              aria-label="Search members by name"
              className="w-[220px]"
            />
            <TableSort table={table} columns={table.getAllColumns()} />
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
          </>
        )}
        renderToolbarAfterSettings={toolbarAction}
      />

      <ConfirmDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open && !setCompanies.isPending) setRevokeTarget(null);
        }}
        title={<>Revoke access to {revokeTarget?.company.name}?</>}
        description={
          <>
            <span className="font-medium text-foreground">
              {revokeTarget?.member.full_name?.trim() || revokeTarget?.member.email}
            </span>{" "}
            loses access to {revokeTarget?.company.name} on their next request; their organization
            membership and role stay. Access to companies you cannot see is untouched.
          </>
        }
        confirmLabel="Revoke"
        pendingLabel="Revoking…"
        isPending={setCompanies.isPending}
        onConfirm={handleConfirmRevoke}
      />

      <CompanyAccessDialog member={accessTarget} onClose={() => setAccessTarget(null)} />
    </div>
  );
}
