"use client";

import { useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";

import { useInfiniteAssetLedgerQuery } from "../hooks/use-asset-ledger-query";
import type { AssetKind } from "../model/asset";
import { getAssetLedgerColumns } from "./asset-ledger-columns";
import { AssetLedgerSummary } from "./asset-ledger-summary";

const KIND_PARAM = "kind";

const KIND_TABS = [
  { value: undefined, label: "All" },
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
] as const;

const isAssetKind = (value: string | null): value is AssetKind =>
  value === "truck" || value === "trailer";

/**
 * Fleet-wide truck/trailer finance + cost ledger (`GET /accounting/assets`).
 * All / Truck / Trailer are a `?kind=` filter on one table, not separate views.
 */
export function AssetLedgerTable() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { truckPageHref, trailerPageHref } = useEntityDetailUrlOpeners();

  const kindParam = searchParams.get(KIND_PARAM);
  const kind: AssetKind | undefined = isAssetKind(kindParam) ? kindParam : undefined;

  const buildHref = (value: AssetKind | undefined) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(KIND_PARAM, value);
    else params.delete(KIND_PARAM);
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  const tabs = KIND_TABS.map((tab) => ({ href: buildHref(tab.value), label: tab.label }));

  const { rows, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage, totals } =
    useInfiniteAssetLedgerQuery({ kind });

  const columns = useMemo(
    () => getAssetLedgerColumns({ truckPageHref, trailerPageHref, showKind: kind === undefined }),
    [truckPageHref, trailerPageHref, kind],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <SectionRouteTabs
        aria-label="Asset kind"
        variant="underline"
        tabs={tabs}
        activeHref={buildHref(kind)}
      />
      <AssetLedgerSummary totals={totals} isLoading={isLoading && rows.length === 0} />
      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId={`accounting-asset-ledger-${kind ?? "all"}`}
          toolbarVariant="bar"
          compactLayout
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
        />
      </div>
    </div>
  );
}
