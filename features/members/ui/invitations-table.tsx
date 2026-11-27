"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { Table as TanstackTable } from "@/shared/ui/data-grid-table";

import { memberEntityApi, useInfiniteMemberInvitationsQuery } from "@/entities/member";
import { useDebouncedValue } from "@/shared/hooks";
import {
  ConfirmDialog,
  SearchField,
  showApiErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
} from "@/shared/ui";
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

import {
  useResendInvitationMutation,
  useRevokeInvitationMutation,
} from "../hooks/use-member-mutations";
import { useMemberInvitationsRealtime } from "../realtime/use-member-invitations-realtime";
import type { MemberInvitationRead } from "../model/types";
import { getInvitationColumns } from "./invitations-columns";

export interface InvitationsTableProps {
  /** Toolbar add-on after the settings button — the Users page puts "Invite members" here. */
  toolbarAction?: ReactNode;
}

/**
 * Administration › Users › Invitations: every invitation of the organization
 * (`GET /core/members/invitations`, BAC-453, `member:create`) on the list
 * canon — querykit filters (status), email search, infinite rows. Pending rows
 * can be resent or revoked (revoke behind a confirm). Not narrowed by
 * `?company=`: the selection is the cache key only.
 */
export function InvitationsTable({ toolbarAction }: InvitationsTableProps = {}) {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "member-invitations",
    memberEntityApi.invitationsQueryConfig,
  );
  // Its own URL key: the Members tab reads `?filters=`, and a status rule
  // carried over from here would be pruned there (and the other way round).
  const { rules, setRules } = useUrlFilterRules("invitationFilters");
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
  } = useInfiniteMemberInvitationsQuery({ search, filters: serverFilters });

  useMemberInvitationsRealtime();

  const resend = useResendInvitationMutation();
  const revoke = useRevokeInvitationMutation();
  const [revokeTarget, setRevokeTarget] = useState<MemberInvitationRead | null>(null);

  const handleResend = useCallback(
    (invitation: MemberInvitationRead) => {
      resend.mutate(invitation.uuid, {
        // Nothing on screen changes for a resend — the toast is the only confirmation.
        onSuccess: () => showSuccessToast(`Invitation resent to ${invitation.email}.`),
        onError: (err) => showApiErrorToast(err, "The invitation could not be resent."),
      });
    },
    [resend],
  );

  const handleConfirmRevoke = useCallback(() => {
    if (!revokeTarget) return;
    revoke.mutate(revokeTarget.uuid, {
      // The row's status turns "Revoked" — no success toast.
      onSuccess: () => setRevokeTarget(null),
      onError: (err) => {
        setRevokeTarget(null);
        showApiErrorToast(err, "The invitation could not be revoked.");
      },
    });
  }, [revokeTarget, revoke]);

  const columns = useMemo(
    () => getInvitationColumns({ onResend: handleResend, onRevoke: setRevokeTarget }),
    [handleResend],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <DataGridTable
        tableId="member-invitations"
        title="Invitations"
        toolbarVariant="bar"
        autoHeight
        columns={columns}
        data={rows}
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
              fallback="Failed to load invitations"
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
          <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
        )}
        renderToolbarRight={(table: TanstackTable<MemberInvitationRead>) => (
          <>
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search by email…"
              aria-label="Search invitations by email"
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
          if (!open && !revoke.isPending) setRevokeTarget(null);
        }}
        title="Revoke this invitation?"
        description={
          <>
            The invitation link sent to{" "}
            <span className="font-medium text-foreground">{revokeTarget?.email}</span> stops
            working, and the companies it would have granted are dropped. You can invite the same
            address again later.
          </>
        }
        confirmLabel="Revoke"
        pendingLabel="Revoking…"
        isPending={revoke.isPending}
        onConfirm={handleConfirmRevoke}
      />
    </div>
  );
}
