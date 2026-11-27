"use client";

import { useMemo, useState } from "react";

import type { MapStatus } from "@/shared/api/generated/models";
import { MAP_STATUSES, MAP_STATUS_CONFIG } from "@/shared/config/map-status";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { cn } from "@/shared/lib/cn";
import { SearchField, toolbarIconButtonClass, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { IconRefreshCw } from "@/shared/ui/icons";
import { QueryFilterError } from "@/shared/ui/query-filters";

import { FuelEconomyDetailDrawer } from "./fuel-economy-detail-drawer";
import { FuelEconomySummary } from "./fuel-economy-summary";
import { useFuelEconomyQuery, useFuelEconomySummary } from "../hooks/use-fuel-economy-query";
import { useFuelEconomyUrl } from "../hooks/use-fuel-economy-url";
import {
  FUEL_ECONOMY_PERIODS,
  MPG_SOURCES,
  MPG_SOURCE_LABEL,
  PERIOD_LABEL,
  type FuelEconomyPeriod,
  type MpgSource,
} from "../model/fuel-economy";
import {
  FUEL_ECONOMY_SORTABLE,
  FUEL_ECONOMY_SORT_FIELDS,
  getFuelEconomyColumns,
} from "./fuel-economy-columns";

const ALL = "all";

const triggerClass = "h-9 rounded-[10px] border-line shadow-none";

const timeFormatter = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/**
 * Fuel Economy: every truck with its MPG for the period, where the figure
 * comes from (the ELD, fuel-card fills, or set by hand), and what the truck is
 * doing now — status, driver, tank level, range, last fill, load, position. A
 * row opens the truck's detail drawer: how the MPG was measured, the gap as a
 * sum with the fills behind it, the tank, trailer and cards.
 * `GET /fleet/trucks/mpg`.
 *
 * Over the table, the fleet at a glance (`FuelEconomySummary`): the average MPG
 * and three alarms — low on fuel, low on DEF, fuel bought that was not burned —
 * each a count across the whole fleet that filters the table when pressed.
 *
 * The period, the status, the source and the pressed cards live in the URL; the
 * table sorts on the server by truck number, MPG, gap, fuel level, range or DEF. There is no realtime event for MPG, so the
 * board asks again every minute while it is on screen and says when it last did.
 */
export function FuelEconomyTable() {
  const {
    period,
    status,
    source,
    gapOnly,
    lowFuelOnly,
    lowDefOnly,
    setPeriod,
    setStatus,
    setSource,
    setGapOnly,
    setLowFuelOnly,
    setLowDefOnly,
  } = useFuelEconomyUrl();
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(FUEL_ECONOMY_SORT_FIELDS);
  const showCompany = useShowCompanyColumn();
  const { truckPageHref, driverPageHref, trailerPageHref, loadPageHref } =
    useEntityDetailUrlOpeners();

  // The open truck is kept by id, so the modal shows the row as the minute's
  // refresh brings it, and closes by itself if the truck leaves the list.
  const [openTruckUuid, setOpenTruckUuid] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const {
    rows,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    dataUpdatedAt,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useFuelEconomyQuery({
    period,
    status,
    source,
    gapOnly,
    lowFuelOnly,
    lowDefOnly,
    search,
    sort: sortParam,
  });
  const summary = useFuelEconomySummary({ period, status, source, search });

  const columns = useMemo(
    () =>
      withServerSortability(
        getFuelEconomyColumns({
          truckHref: truckPageHref,
          driverHref: driverPageHref,
          loadHref: loadPageHref,
          showCompany,
        }),
        FUEL_ECONOMY_SORT_FIELDS,
        FUEL_ECONOMY_SORTABLE,
      ),
    [truckPageHref, driverPageHref, loadPageHref, showCompany],
  );

  const openRow = useMemo(
    () => (openTruckUuid ? (rows.find((row) => row.uuid === openTruckUuid) ?? null) : null),
    [rows, openTruckUuid],
  );

  const narrowed = Boolean(status || source || search || gapOnly || lowFuelOnly || lowDefOnly);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FuelEconomySummary
        summary={summary.data}
        isLoading={summary.isLoading}
        lowFuelOnly={lowFuelOnly}
        lowDefOnly={lowDefOnly}
        gapOnly={gapOnly}
        onLowFuelOnly={setLowFuelOnly}
        onLowDefOnly={setLowDefOnly}
        onGapOnly={setGapOnly}
      />
      <DataGridTable
        tableId="fuel-economy"
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        estimatedRowHeight={55}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        onRowClick={(row) => setOpenTruckUuid(row.uuid)}
        isLoading={isLoading}
        serverSorting={{ sorting, onSortingChange }}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        emptyState={
          <div className="flex flex-col items-center gap-1 py-10 text-center">
            <p className="text-sm font-medium text-label">
              {narrowed ? "No trucks match these filters" : "No trucks yet"}
            </p>
            <p className="text-sm text-label-secondary">
              {narrowed
                ? "Clear the search, let go of a card above, or pick another status or source."
                : "Trucks appear here with their MPG once the fleet has some."}
            </p>
          </div>
        }
        renderToolbarLeft={() => (
          <>
            <Select value={period} onValueChange={(next) => setPeriod(next as FuelEconomyPeriod)}>
              <SelectTrigger className={cn(triggerClass, "w-[150px]")} aria-label="Period">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FUEL_ECONOMY_PERIODS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {PERIOD_LABEL[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={status ?? ALL}
              onValueChange={(next) => setStatus(next === ALL ? null : (next as MapStatus))}
            >
              <SelectTrigger className={cn(triggerClass, "w-[150px]")} aria-label="Status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                {MAP_STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {MAP_STATUS_CONFIG[value].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={source ?? ALL}
              onValueChange={(next) => setSource(next === ALL ? null : (next as MpgSource))}
            >
              <SelectTrigger className={cn(triggerClass, "w-[160px]")} aria-label="MPG source">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All sources</SelectItem>
                {MPG_SOURCES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {MPG_SOURCE_LABEL[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
        renderToolbarRight={() => (
          <>
            <span
              className="hidden text-xs whitespace-nowrap text-label-tertiary xl:inline"
              aria-live="polite"
            >
              {dataUpdatedAt ? `Updated ${timeFormatter.format(new Date(dataUpdatedAt))}` : null}
            </span>
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Truck, driver or trailer"
              aria-label="Search trucks"
              className="w-[240px]"
            />
          </>
        )}
        renderToolbarEnd={
          <Button
            type="button"
            variant="outline"
            size="icon"
            className={toolbarIconButtonClass}
            aria-label="Refresh now"
            title="Refresh now"
            disabled={isFetching}
            onClick={() => {
              void refetch();
              void summary.refetch();
            }}
          >
            <IconRefreshCw
              className={cn("size-5", isFetching && "animate-spin motion-reduce:animate-none")}
              aria-hidden
            />
          </Button>
        }
        renderBeforeBody={
          <QueryFilterError
            isError={isError}
            error={error}
            fallback="Failed to load fuel economy"
            onRetry={() => void refetch()}
            isRetrying={isFetching}
          />
        }
      />
      <FuelEconomyDetailDrawer
        row={openRow}
        period={period}
        onClose={() => setOpenTruckUuid(null)}
        truckHref={truckPageHref}
        driverHref={driverPageHref}
        trailerHref={trailerPageHref}
        loadHref={loadPageHref}
      />
    </div>
  );
}
