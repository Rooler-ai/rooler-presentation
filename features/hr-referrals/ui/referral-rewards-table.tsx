"use client";

import React, { useCallback, useMemo, useState } from "react";
import type { Table as TanstackTable } from "@/shared/ui/data-grid-table";

import { useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { TableSort } from "@/shared/ui/table-toolbar";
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

import { hrReferralsApi } from "../api/requests";
import { useInfiniteReferralRewardsQuery } from "../hooks/use-referral-rewards-query";
import { useReferralRewardDetailQuery } from "../hooks/use-referral-reward-detail-query";
import type { ReferralRewardListRead } from "../model/types";
import { getReferralRewardColumns } from "./referral-rewards-columns";
import { ReferralRewardDetailDrawer } from "./referral-reward-detail-drawer";

/**
 * HR Referral payouts — server-driven table of referral bonus rewards
 * (`GET /api/v1/hr/referral-rewards`) with query filters and sort.
 */
export function ReferralRewardsTable() {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "hr-referrals",
    hrReferralsApi.queryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const serverFilters = useMemo(
    () => rulesToFiltersParam(rules, queryConfig),
    [rules, queryConfig],
  );

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteReferralRewardsQuery({
    filters: serverFilters,
  });

  const [openUuid, setOpenUuid] = useState<string | null>(null);
  const handleOpen = useCallback((row: ReferralRewardListRead) => setOpenUuid(row.uuid), []);

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () => getReferralRewardColumns({ onOpen: handleOpen, showCompany }),
    [handleOpen, showCompany],
  );

  const detail = useReferralRewardDetailQuery(openUuid);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <DataGridTable
        tableId="hr-referrals"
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
              isError={isListError}
              error={listError}
              fallback="Failed to load referral rewards"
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
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={() => (
          <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
        )}
        renderToolbarRight={(table: TanstackTable<ReferralRewardListRead>) => (
          <>
            <TableSort table={table} columns={table.getAllColumns()} />
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
            />
          </>
        )}
      />

      <ReferralRewardDetailDrawer
        uuid={openUuid}
        open={Boolean(openUuid)}
        onOpenChange={(o) => {
          if (!o) setOpenUuid(null);
        }}
        data={detail.data}
        isLoading={detail.isLoading}
        isError={detail.isError}
      />
    </div>
  );
}

export default React.memo(ReferralRewardsTable);
