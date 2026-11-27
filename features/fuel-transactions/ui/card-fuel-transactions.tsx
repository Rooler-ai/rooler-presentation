"use client";

import { memo, useMemo, useState } from "react";

import { COMPANY_COLUMN_ID, useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";
import { fuelTransactionsQueryConfig } from "@/shared/api/generated/fuel-transactions/fuel-transactions";

import { useInfiniteFuelTransactionsQuery } from "../hooks/use-fuel-transactions-query";
import { FuelTransactionDetailModal } from "./fuel-transaction-detail-modal";
import { getFuelTransactionColumns } from "./fuel-transactions-columns";

/**
 * The card page's narrow column shows the reconciliation essentials only — the
 * standalone purchases table carries the full field set (network ids, the money
 * breakdown, audit stamps), which would overflow this layout.
 */
const CARD_COLUMN_IDS = new Set([
  "transaction_at",
  "card_number",
  "driver",
  "truck",
  // A card is org-owned, so its purchases may be filed under several companies.
  COMPANY_COLUMN_ID,
  "product",
  "quantity",
  "net_amount",
  "station",
  "attribution",
  "charged",
]);

export interface CardFuelTransactionsProps {
  cardUuid: string;
  /** The card's full number — the fallback scope when no card filter is exposed. */
  cardNumber: string;
}

/**
 * Every purchase swiped on one card (Figma 1113:71510, left column). The
 * toolbar stays out of the way — the card page owns the header.
 *
 * Scoping is driven by the endpoint's runtime `query-config`: the filterable
 * set is server-owned, and asking for a field it doesn't expose is a 400
 * ("Unknown or disallowed filter field"). We take the first card-ish field it
 * declares, and fall back to a search on the number when it declares none.
 */
export function CardFuelTransactions({ cardUuid, cardNumber }: CardFuelTransactionsProps) {
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "fuel-transactions",
    fuelTransactionsQueryConfig,
  );

  const scope = useMemo(() => {
    const candidates = [
      { field: "card.uuid", value: cardUuid },
      { field: "card_uuid", value: cardUuid },
      { field: "card_number", value: cardNumber },
    ];
    const supported = candidates.find((candidate) =>
      supportsFilter(queryConfig, candidate.field, "$eq"),
    );
    return supported
      ? { filters: JSON.stringify({ [supported.field]: { $eq: supported.value } }) }
      : // Last resort: the number is part of the endpoint's search index.
        { search: cardNumber };
  }, [queryConfig, cardUuid, cardNumber]);

  const { rows, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteFuelTransactionsQuery({
      ...scope,
      // Wait for the config — a request fired on a guess is the 400 above.
      enabled: !isConfigLoading,
    });

  // Under one company the Company column would repeat that name on every row.
  // Hidden until the accessible companies are known (no column flashing in).
  const showCompany = useShowCompanyColumn();

  const columns = useMemo(
    () =>
      getFuelTransactionColumns({ showHeaderIcons: false }).filter(
        (column) =>
          column.id !== undefined &&
          CARD_COLUMN_IDS.has(column.id) &&
          (showCompany || column.id !== COMPANY_COLUMN_ID),
      ),
    [showCompany],
  );

  return (
    // `flex-initial`: the grid takes only the height its rows need — a card with
    // three purchases must not stretch a bordered table down the whole page.
    <div className="flex min-h-0 flex-initial flex-col">
      <DataGridTable
        tableId="fuel-card-transactions"
        compactLayout
        autoHeight
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isConfigLoading || isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        onRowClick={(row) => setSelectedUuid(row.uuid)}
        renderToolbar={() => null}
      />

      <FuelTransactionDetailModal
        txnUuid={selectedUuid}
        open={Boolean(selectedUuid)}
        onOpenChange={(next) => {
          if (!next) setSelectedUuid(null);
        }}
      />
    </div>
  );
}

export default memo(CardFuelTransactions);
