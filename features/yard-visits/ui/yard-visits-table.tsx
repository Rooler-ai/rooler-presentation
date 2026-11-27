"use client";

import { useMemo, useState } from "react";

import type { YardVisitRead } from "@/shared/api/generated/models";
import { yardVisitsYardVisitsQueryConfig } from "@/shared/api/generated/yard-visits/yard-visits";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { formatShortDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  COMPANY_COLUMN_ID,
  COMPANY_SORT_FIELD,
  EntityLink,
  SearchField,
  companyColumn,
  toolbarIconButtonClass,
  useScopedRouter,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { IconPlus } from "@/shared/ui/icons";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";

import { useYardVisits } from "../hooks/use-yard-visits";
import { YARD_VISIT_PURPOSE_OPTIONS, YARD_VISIT_STATUS_CONFIG } from "../model/labels";
import { YardVisitFormDialog } from "./yard-visit-form-dialog";
import { YardVisitStatus } from "./yard-visit-status";

const SORT_FIELDS: SortFieldMap = {
  planned: "planned_at",
  purpose: "purpose",
  status: "status",
  arrived: "arrived_at",
  [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD,
};

const FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  status: YARD_VISIT_STATUS_CONFIG.map((entry) => ({
    value: entry.value,
    label: entry.label,
    dotColor: entry.color,
  })),
  purpose: [...YARD_VISIT_PURPOSE_OPTIONS],
};

const Dash = () => <span className="text-label-tertiary">—</span>;

function getColumns(driverHref: (uuid: string) => string): ColumnDef<YardVisitRead>[] {
  return [
    {
      id: "planned",
      accessorFn: (row) => row.planned_at,
      header: "Planned for",
      size: 160,
      cell: ({ row }) => (
        <span className="tabular-nums">{formatShortDateTime(row.original.planned_at)}</span>
      ),
    },
    {
      id: "driver",
      accessorFn: (row) => row.driver.name ?? "",
      header: "Driver",
      size: 190,
      cell: ({ row }) => (
        <EntityLink href={driverHref(row.original.driver.uuid)} className="truncate">
          {row.original.driver.name ?? "Driver"}
        </EntityLink>
      ),
    },
    {
      id: "purpose",
      accessorFn: (row) => row.purpose_label,
      header: "Purpose",
      size: 190,
      cell: ({ row }) => <span className="truncate">{row.original.purpose_label}</span>,
    },
    {
      id: "where",
      accessorFn: (row) => row.yard?.name ?? row.location_text ?? "",
      header: "Where",
      size: 220,
      cell: ({ row }) => {
        const where = row.original.yard?.name ?? row.original.location_text;
        return where ? <span className="truncate">{where}</span> : <Dash />;
      },
    },
    {
      id: "truck",
      accessorFn: (row) => row.truck?.name ?? "",
      header: "Truck",
      size: 110,
      cell: ({ row }) =>
        row.original.truck?.name ? <span>{row.original.truck.name}</span> : <Dash />,
    },
    {
      id: "trailer",
      accessorFn: (row) => row.trailer?.name ?? "",
      header: "Trailer",
      size: 110,
      cell: ({ row }) =>
        row.original.trailer?.name ? <span>{row.original.trailer.name}</span> : <Dash />,
    },
    {
      id: "status",
      accessorFn: (row) => row.status,
      header: "Status",
      size: 130,
      cell: ({ row }) => <YardVisitStatus status={row.original.status} />,
    },
    {
      id: "arrived",
      accessorFn: (row) => row.arrived_at ?? "",
      header: "Arrived",
      size: 160,
      cell: ({ row }) =>
        row.original.arrived_at ? (
          <span className="tabular-nums">{formatShortDateTime(row.original.arrived_at)}</span>
        ) : (
          <Dash />
        ),
    },
  ];
}

/** Fleet › Yard visits: the server-driven list and "Plan a visit". */
export function YardVisitsTable() {
  const router = useScopedRouter();
  const { driverPageHref } = useEntityDetailUrlOpeners();
  const canManage = useCan(PERMISSIONS.YARD_VISIT_MANAGE);
  const showCompany = useShowCompanyColumn();
  const [planOpen, setPlanOpen] = useState(false);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "yard-visits",
    yardVisitsYardVisitsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);

  const { sorting, onSortingChange } = useUrlTableSort(SORT_FIELDS);
  const activeSort = sorting[0];
  const sort = activeSort
    ? `${SORT_FIELDS[activeSort.id]}:${activeSort.desc ? "desc" : "asc"}`
    : undefined;

  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim()) || undefined;

  const visits = useYardVisits({ filters, sort, search });

  const columns = useMemo(
    () =>
      withServerSortability(
        [
          ...(showCompany ? [companyColumn<YardVisitRead>((row) => row.company)] : []),
          ...getColumns(driverPageHref),
        ],
        SORT_FIELDS,
        queryConfig?.sortable ?? [],
      ),
    [showCompany, driverPageHref, queryConfig?.sortable],
  );

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-4">
      <QueryFilterError
        isError={visits.isError}
        error={visits.error}
        fallback="Failed to load yard visits"
        onRetry={() => void visits.refetch()}
        isRetrying={visits.isFetching}
      />
      <DataGridTable
        tableId="yard-visits-table"
        toolbarVariant="bar"
        flushToolbar
        compactLayout
        columns={columns}
        data={visits.rows}
        getRowId={(row) => row.uuid}
        serverSorting={{ sorting, onSortingChange }}
        isLoading={visits.isLoading}
        fetchNextPage={() => void visits.fetchNextPage()}
        hasNextPage={Boolean(visits.hasNext)}
        isFetchingNextPage={visits.isFetchingNextPage}
        onRowClick={(row) => router.push(`/fleet/yard-visits/${row.uuid}`)}
        emptyState={
          <p className="py-4 text-sm text-label-secondary">
            {rules.length > 0 || search ? "Nothing matches." : "No yard visits yet."}
          </p>
        }
        renderToolbarLeft={() => (
          <div className="flex flex-wrap items-center gap-2">
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
            <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
          </div>
        )}
        renderToolbarRight={() => (
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search yard visits"
            className="w-[240px]"
          />
        )}
        renderBeforeBody={
          <QueryFilterPanel
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            options={FILTER_OPTIONS}
            open={filtersOpen}
          />
        }
        renderToolbarAfterSettings={
          canManage ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => setPlanOpen(true)}
            >
              <IconPlus className="mr-1.5 size-4" />
              Plan a visit
            </Button>
          ) : undefined
        }
      />
      <YardVisitFormDialog
        open={planOpen}
        onOpenChange={setPlanOpen}
        onSaved={(uuid) => router.push(`/fleet/yard-visits/${uuid}`)}
      />
    </div>
  );
}
