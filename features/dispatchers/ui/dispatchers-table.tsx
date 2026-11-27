"use client";

import React, { useMemo, useState } from "react";

import { useInfiniteDispatchersQuery } from "@/entities/dispatcher";
import { dispatchersDispatcherQueryConfig } from "@/shared/api/generated/dispatchers/dispatchers";
import { useDebouncedValue } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { ScopedLink, SearchField, toolbarIconButtonClass } from "@/shared/ui";

import { getDispatcherColumns } from "./columns";

/** column.id → backend sort field; intersected with `query-config.sortable`,
 *  so a field this list guesses wrong simply stays unsortable. The member
 *  allowlist has no email / phone / employment fields any more. */
const DISPATCHER_SORT_FIELDS: SortFieldMap = {
  name: "user.first_name",
  role: "role_obj.name",
  status: "status",
};

/**
 * Dispatchers are not created here: they are members whose role can dispatch.
 * The empty state says so and sends the user to the Members page — a
 * `ScopedLink`, so the `?company=` selection survives the click.
 */
function DispatchersEmptyState() {
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
      <p className="text-sm font-medium text-label">No dispatchers in the selected companies</p>
      <p className="max-w-[460px] text-sm text-label-secondary">
        Dispatchers are organization members whose role can dispatch (trip:dispatch). Add one by
        inviting a member with a dispatching role and access to the company —{" "}
        <ScopedLink
          href="/company-settings/users"
          className="text-primary underline-offset-4 hover:underline"
        >
          open Members
        </ScopedLink>
        .
      </p>
    </div>
  );
}

export interface DispatchersTableProps {
  /** Set in `app/` — toolbar wrapper (section command bar), as on other lists. */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
}

export function DispatchersTable({ renderToolbar }: DispatchersTableProps) {
  // ── Server-side filters (driven by query-config, synced to URL) ─────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "dispatchers",
    dispatchersDispatcherQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(DISPATCHER_SORT_FIELDS);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const {
    rows,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteDispatchersQuery({
    search: search || undefined,
    filters,
    sort: sortParam,
  });

  const columns = useMemo(
    () =>
      withServerSortability(getDispatcherColumns(), DISPATCHER_SORT_FIELDS, queryConfig?.sortable),
    [queryConfig?.sortable],
  );

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load dispatchers"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="dispatchers-table-main"
          autoHeight
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          columns={columns}
          data={rows}
          serverSorting={{ sorting, onSortingChange }}
          enableUserColumnPinLeft
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          renderToolbar={renderToolbar}
          emptyState={<DispatchersEmptyState />}
          renderToolbarRight={() => (
            // The member search matches first / last name only (not email or
            // phone), so the field says so.
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search by name"
              aria-label="Search dispatchers by name"
              className="w-[240px]"
            />
          )}
          renderToolbarEnd={
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
          }
          renderBeforeBody={
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          }
        />
      </div>
    </div>
  );
}

export default React.memo(DispatchersTable);
