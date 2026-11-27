"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { useUrlParam } from "@/shared/hooks";
import { ReportingBoundary } from "@/shared/ui";
import { useUrlFilterRules } from "@/shared/ui/query-filters";
import { useScopeKey } from "@/shared/tenancy";

import {
  buildFleetFilterConfig,
  countFleetStatuses,
  filterFleetByStatus,
  filterFleetVehicles,
  parseStatusFilter,
  type FleetStatusFilter,
} from "../lib";
import { useFleetTruckDetail, useFleetTrucksQuery } from "../hooks";
import { useFleetMapRealtime } from "../realtime";
import type { FleetVehicle } from "../model";
import { FleetEngineLegend } from "./fleet-engine-legend";
import { FleetMap } from "./fleet-map.lazy";
import { FleetStatusBar } from "./fleet-status-bar";
import { FleetVehicleDetailPanel } from "./fleet-vehicle-detail-panel";
import { FleetVehicleListPanel } from "./fleet-vehicle-list-panel";

const NO_TRUCKS: FleetVehicle[] = [];

/**
 * The map page's body (Figma 5172:81740): the list panel beside the map card,
 * the status bar floating over the map. One set of filters drives both — the
 * search and the dispatcher scope everything (and what the bar counts), the
 * bar's status then narrows the list and the pins alike.
 *
 * Opening a truck — its card or its pin (Figma 5204:89503) — swaps the list
 * for its detail panel and leaves only that truck on the map. Its pin, the
 * panel's arrow and the browser's Back close it again. It lives in `?truck=`,
 * so a reload or a shared link reopens it.
 */
export function FleetMapView() {
  const trucksQuery = useFleetTrucksQuery();
  const vehicles = trucksQuery.data ?? NO_TRUCKS;
  const scopeKey = useScopeKey();
  useFleetMapRealtime(scopeKey);

  const [search, setSearch] = useState("");
  // Typing stays instant; filtering a large fleet trails a frame behind.
  const deferredSearch = useDeferredValue(search);
  const { rules, setRules } = useUrlFilterRules();
  // In the address like the dispatcher filter, so a reload or a shared link
  // keeps the tab. Replaced, not pushed: a tab click is no step to go Back to.
  const [statusParam, setStatusParam] = useUrlParam("status", { native: true, method: "replace" });
  const status = parseStatusFilter(statusParam);
  const setStatus = useCallback(
    (next: FleetStatusFilter) => setStatusParam(next === "all" ? null : next),
    [setStatusParam],
  );
  const [selectedUuid, pushSelected] = useUrlParam("truck", { native: true });
  const [, replaceSelected] = useUrlParam("truck", { native: true, method: "replace" });
  const listScrollRef = useRef(0);
  /* Opening a truck adds a history entry, so the browser's Back closes it.
     Closing it any other way (the arrow, its own pin) must be that same Back:
     a new entry would leave the open truck one Back away. A page loaded
     straight onto a truck has no list entry behind it, so there the close
     rewrites the address in place. */
  const openedHereRef = useRef(false);
  useEffect(() => {
    // However the truck left the address — Back included — its entry is gone.
    if (!selectedUuid) openedHereRef.current = false;
  }, [selectedUuid]);
  const closeTruck = useCallback(() => {
    if (openedHereRef.current) window.history.back();
    else replaceSelected(null);
  }, [replaceSelected]);
  // A card or a pin opens its truck; the open truck's own pin closes it again.
  const toggleTruck = useCallback(
    (uuid: string) => {
      if (uuid === selectedUuid) {
        closeTruck();
        return;
      }
      openedHereRef.current = true;
      pushSelected(uuid);
    },
    [selectedUuid, closeTruck, pushSelected],
  );

  const filterConfig = useMemo(() => buildFleetFilterConfig(vehicles), [vehicles]);
  const scoped = useMemo(
    () => filterFleetVehicles(vehicles, { search: deferredSearch, rules }),
    [vehicles, deferredSearch, rules],
  );
  const counts = useMemo(() => countFleetStatuses(scoped), [scoped]);
  const visible = useMemo(() => filterFleetByStatus(scoped, status), [scoped, status]);

  // Looked up in the whole fleet: an open truck stays open whatever the filters say.
  // An unknown uuid (a stale link) just shows the list.
  const selected = useMemo(
    () => (selectedUuid ? (vehicles.find((v) => v.uuid === selectedUuid) ?? null) : null),
    [vehicles, selectedUuid],
  );
  const truckDetail = useFleetTruckDetail(selected?.uuid ?? null);
  const selectedOnMap = useMemo(() => (selected ? [selected] : null), [selected]);
  const focus = useMemo(
    () =>
      selected?.latitude != null && selected.longitude != null
        ? { latitude: selected.latitude, longitude: selected.longitude }
        : null,
    [selected],
  );

  return (
    <div className="flex min-h-0 flex-1 gap-2 px-4 pt-3 pb-4">
      <ReportingBoundary
        name="fleet-map-panel"
        variant="compact"
        fallbackClassName="w-[340px] shrink-0"
      >
        {selected ? (
          <FleetVehicleDetailPanel
            vehicle={selected}
            detail={truckDetail.detail}
            isDetailLoading={truckDetail.isLoading}
            onBack={closeTruck}
            className="w-[340px] shrink-0"
          />
        ) : (
          <FleetVehicleListPanel
            vehicles={visible}
            isLoading={trucksQuery.isPending}
            isError={trucksQuery.isError}
            onRetry={() => void trucksQuery.refetch()}
            totalCount={vehicles.length}
            search={search}
            onSearchChange={setSearch}
            filterConfig={filterConfig}
            rules={rules}
            onRulesChange={setRules}
            onSelect={toggleTruck}
            scrollOffsetRef={listScrollRef}
            className="w-[340px] shrink-0"
          />
        )}
      </ReportingBoundary>
      <div className="relative min-w-0 flex-1 overflow-hidden rounded-2xl bg-surface-card">
        {/* Mounted once the first trucks are in, so it opens framed on them
            (or on the truck in the URL) instead of on an empty country. Keyed
            on data, not on success: a failed background poll keeps the data,
            and must not tear the map down. */}
        {trucksQuery.data ? (
          <>
            <FleetMap
              vehicles={selectedOnMap ?? visible}
              focus={focus}
              onSelect={toggleTruck}
              className="size-full"
            />
            <FleetEngineLegend className="absolute top-2 right-2 z-10" />
          </>
        ) : null}
        {selected && !focus ? (
          // The open truck has never reported a position: say so, rather than
          // leave an empty map to be read as a failure.
          <p className="absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-label-secondary shadow-[0px_1px_8px_0px_rgba(137,134,134,0.25)]">
            No location reported for {selected.number} yet.
          </p>
        ) : null}
        {selected ? null : (
          <FleetStatusBar
            value={status}
            onChange={setStatus}
            total={scoped.length}
            counts={counts}
            className="absolute top-2 left-2 z-10"
          />
        )}
      </div>
    </div>
  );
}
