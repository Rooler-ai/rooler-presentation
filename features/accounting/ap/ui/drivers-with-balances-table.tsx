"use client";

import React, { useMemo, useState } from "react";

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
import type { BalanceRead } from "@/shared/api/generated/models";
import { accountingApV2BalancesDriversQueryConfigRoute } from "@/shared/api/generated/accounting-—-ap-v2-balances/accounting-—-ap-v2-balances";

import { useInfiniteDriversWithBalancesQuery } from "../hooks/use-driver-balances-query";
import { mapDriverWithBalancesToRow } from "../model/driver-balance";
import { getDriversWithBalancesColumns } from "./drivers-with-balances-columns";
import { DriverBalanceCreateDialog } from "./driver-balance-create-dialog";
import { NewBalanceButton } from "./balance-table-controls";

export interface DriversWithBalancesTableProps {
  /** Drill into the balances of a single driver. */
  onOpenDriver: (driverUuid: string) => void;
  /** Fired after the create dialog succeeds (navigate to the driver). */
  onBalanceCreated?: (balance: BalanceRead) => void;
}

/** Landing "Drivers" tab (Figma 798:24809): one row per driver with balances,
 * ALL statuses (a Status rule in the filter panel narrows the scope). */
export function DriversWithBalancesTable({
  onOpenDriver,
  onBalanceCreated,
}: DriversWithBalancesTableProps) {
  const [createOpen, setCreateOpen] = useState(false);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ap-driver-balances-drivers",
    accountingApV2BalancesDriversQueryConfigRoute,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows: reads,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteDriversWithBalancesQuery({ status: null, filters });

  // This endpoint's rows can be driver- OR vendor-held (`DriverWithBalances`
  // mirrors `BalanceRead`'s driver/vendor duality) — but this landing table's
  // only click target is `onOpenDriver` → `/balances/driver/{uuid}`, and the
  // Vendor tab already covers vendor aggregates via its own picker. Keep this
  // list driver-only so a vendor row can't render a blank name / dead link.
  const rows = useMemo(
    () => reads.filter((d) => d.driver).map(mapDriverWithBalancesToRow),
    [reads],
  );

  const columns = useMemo(() => getDriversWithBalancesColumns({ onOpenDriver }), [onOpenDriver]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <DataGridTable
        tableId="drivers-with-balances-table"
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        enableSelection
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        toolbarVariant="bar"
        compactLayout
        // No row click — only the driver name opens the drill-in.
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={() => (
          <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
        )}
        renderToolbarEnd={
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            className="size-9 shadow-none"
          />
        }
        renderToolbarAfterSettings={<NewBalanceButton onClick={() => setCreateOpen(true)} />}
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load driver balances"
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          </>
        }
      />

      <DriverBalanceCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={onBalanceCreated}
        ownerKind="driver"
      />
    </div>
  );
}

export default React.memo(DriversWithBalancesTable);
