"use client";

import { useMemo, useState } from "react";

import { useDebouncedValue, useUrlParam } from "@/shared/hooks";
import { formatMoney } from "@/shared/lib/format";
import { companyColumn, DriverPageLink, SearchField, useShowCompanyColumn } from "@/shared/ui";
import { Switch } from "@/shared/ui/components/switch";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  rulesToFiltersParam,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import type { DriverSafetyRow } from "../../api/safety-analytics";
import {
  useDriverSafetyQueryConfig,
  useInfiniteDriverSafetyQuery,
} from "../../hooks/use-safety-analytics";
import type { AnalyticsPeriod } from "../../model/types";

/** The panel's rules live in the URL under their own key — the page's `?filters=` is nobody's. */
const DRIVER_SAFETY_FILTERS_PARAM = "safety_filters";
/** `?safety_all=1` — every active driver, the ones with nothing in the period too. */
const INCLUDE_EMPTY_PARAM = "safety_all";

const int = (value: number): string => value.toLocaleString("en-US");
const moneyOrDash = (value: number | null): string => (value === null ? "—" : formatMoney(value));

/** "3 · $1,240" — a count with the money it stands for under it. */
function CountMoney({ count, amount }: { count: number; amount: number | null }) {
  return (
    <span className="flex flex-col items-end leading-tight">
      <span className="tabular-nums text-label">{int(count)}</span>
      <span className="text-xs tabular-nums text-label-tertiary">{moneyOrDash(amount)}</span>
    </span>
  );
}

function buildColumns(showCompany: boolean): ColumnDef<DriverSafetyRow>[] {
  return [
    {
      id: "driver",
      accessorKey: "name",
      header: "Driver",
      cell: ({ row }) => (
        <DriverPageLink driverUuid={row.original.driverUuid} name={row.original.name} />
      ),
      size: 240,
      minSize: 180,
      enableHiding: false,
    },
    ...(showCompany ? [companyColumn<DriverSafetyRow>((row) => row.company)] : []),
    {
      id: "cases",
      accessorKey: "totalCases",
      header: "Cases",
      cell: ({ row }) => (
        <CountMoney count={row.original.totalCases} amount={row.original.totalAmount} />
      ),
      size: 110,
      minSize: 110,
    },
    {
      id: "open",
      accessorKey: "openClaimsCount",
      header: "Open claims",
      cell: ({ row }) => (
        <CountMoney count={row.original.openClaimsCount} amount={row.original.openClaimsAmount} />
      ),
      size: 130,
      minSize: 130,
    },
    {
      id: "closed",
      accessorKey: "closedClaimsCount",
      header: "Closed claims",
      cell: ({ row }) => (
        <CountMoney
          count={row.original.closedClaimsCount}
          amount={row.original.closedClaimsAmount}
        />
      ),
      size: 130,
      minSize: 130,
    },
    {
      id: "clean",
      accessorKey: "cleanInspectionsCount",
      header: "Clean insp.",
      cell: ({ row }) => (
        <CountMoney
          count={row.original.cleanInspectionsCount}
          amount={row.original.cleanInspectionsAmount}
        />
      ),
      size: 130,
      minSize: 130,
    },
    {
      id: "unclean",
      accessorKey: "uncleanInspectionsCount",
      header: "Unclean insp.",
      cell: ({ row }) => (
        <CountMoney
          count={row.original.uncleanInspectionsCount}
          amount={row.original.uncleanInspectionsAmount}
        />
      ),
      size: 140,
      minSize: 140,
    },
    {
      id: "violations",
      accessorKey: "violations",
      header: "Violations",
      cell: ({ row }) => <span className="tabular-nums">{int(row.original.violations)}</span>,
      size: 110,
      minSize: 110,
    },
    {
      id: "points",
      accessorKey: "smsPoints",
      header: "SMS pts",
      cell: ({ row }) => (
        <span className="font-mono tabular-nums text-label">{int(row.original.smsPoints)}</span>
      ),
      size: 100,
      minSize: 100,
    },
    {
      id: "score",
      accessorKey: "inspectionScore",
      header: "Score",
      cell: ({ row }) =>
        row.original.inspectionScore === null ? (
          <span className="text-label-tertiary">—</span>
        ) : (
          <span className="tabular-nums">{row.original.inspectionScore}</span>
        ),
      size: 90,
      minSize: 90,
    },
  ];
}

/**
 * Every driver's safety record for the period (`analytics/driver-safety-summary`,
 * BAC-514): a server-paged grid with the backend's filter panel
 * (`/query-config`), a name search and a switch to list the drivers with
 * nothing in the period too. The driver's name opens the driver's page; the
 * money under a count is what those cases cost. The open / closed split
 * follows each driver's claims by their status today, so its sums may differ
 * from the period summary above, which closes claims by `closed_at`.
 */
export function DriverSafetyTable({ period }: { period: AnalyticsPeriod }) {
  const showCompany = useShowCompanyColumn();
  const { data: queryConfig, isLoading: isConfigLoading } = useDriverSafetyQueryConfig();
  const { rules, setRules } = useUrlFilterRules(DRIVER_SAFETY_FILTERS_PARAM);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);
  const [includeEmptyParam, setIncludeEmptyParam] = useUrlParam(INCLUDE_EMPTY_PARAM, {
    method: "replace",
  });
  const includeEmpty = includeEmptyParam === "1";

  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const list = useInfiniteDriverSafetyQuery(period, {
    search: search || undefined,
    filters,
    includeEmpty: includeEmpty || undefined,
  });

  const columns = useMemo(() => buildColumns(showCompany), [showCompany]);
  const total = list.data?.pages[0]?.meta?.total ?? list.rows.length;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={rules.length}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-label-secondary">
            <Switch
              checked={includeEmpty}
              onCheckedChange={(on) => setIncludeEmptyParam(on ? "1" : null)}
              aria-label="Also list drivers with nothing in the period"
            />
            <span className="whitespace-nowrap">Every active driver</span>
          </label>
          <span className="text-xs text-label-tertiary tabular-nums">
            {int(total)} {total === 1 ? "driver" : "drivers"}
          </span>
        </div>
        <SearchField
          value={searchInput}
          onChange={setSearchInput}
          aria-label="Search drivers"
          placeholder="Driver name"
          className="w-56"
        />
      </div>
      <QueryFilterPanel
        config={queryConfig}
        rules={rules}
        onChange={setRules}
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
      />
      <QueryFilterError
        isError={list.isError}
        error={list.error}
        fallback="Couldn't load the drivers' safety records."
        onRetry={() => void list.refetch()}
        isRetrying={list.isFetching}
      />
      <DataGridTable
        tableId="analytics-driver-safety"
        columns={columns}
        data={list.rows}
        getRowId={(row) => row.driverUuid}
        isLoading={list.isPending}
        fetchNextPage={() => void list.fetchNextPage()}
        hasNextPage={Boolean(list.hasNext)}
        isFetchingNextPage={list.isFetchingNextPage}
        toolbarVariant="bar"
        showToolbarSort
        toolbarSortAlign="end"
        autoHeight
        compactLayout
      />
    </div>
  );
}
