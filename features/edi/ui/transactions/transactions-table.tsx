"use client";

import { memo, useMemo, useState } from "react";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import { useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { DetailPanelBody, ResponsiveDetailShell } from "@/shared/ui/detail-shell";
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
import { ediEdiTransactionsQueryConfig } from "@/shared/api/generated/edi/edi";
import type { EdiTransactionDetailRead } from "@/shared/api/generated/models";

import { useEdiTransactionDetailQuery } from "../../hooks/use-edi-transaction-detail-query";
import { useInfiniteEdiTransactionsQuery } from "../../hooks/use-edi-transactions-query";
import { getTransactionsColumns } from "./transactions-columns";
import { TransactionDetailPanel } from "./transaction-detail-panel";

/**
 * The document ledger. Every 204/990/214/210 the selected companies traded, with
 * all four status tracks kept separate — filter by `processing_status:failed`
 * for the retry worklist, or `business_number` to stitch a shipment's whole
 * 204→990→214→210 history together.
 */
export function TransactionsTable() {
  const isMobile = useIsMobile();

  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "edi-transactions",
    ediEdiTransactionsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules("edi_transactions_filters");
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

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
  } = useInfiniteEdiTransactionsQuery({ filters });

  const detailQuery = useEdiTransactionDetailQuery(selectedUuid);
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () => getTransactionsColumns({ onOpen: setSelectedUuid, showCompany }),
    [showCompany],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="edi-transactions"
        autoHeight
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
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
          />
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load EDI transactions"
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

      <ResponsiveDetailShell
        isMobile={isMobile}
        open={Boolean(selectedUuid)}
        onCloseAction={() => setSelectedUuid(null)}
        sheetAriaTitle="Transaction details"
      >
        <DetailPanelBody<EdiTransactionDetailRead>
          isLoading={detailQuery.isLoading}
          isError={detailQuery.isError}
          errorMessage="Failed to load the transaction."
          detail={detailQuery.data}
          skeletonRows={10}
          skeletonVariant={isMobile ? "drawer" : "sheet"}
          notFoundMessage="Transaction not found"
          render={(transaction) => <TransactionDetailPanel data={transaction} />}
        />
      </ResponsiveDetailShell>
    </div>
  );
}

export default memo(TransactionsTable);
