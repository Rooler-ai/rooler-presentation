"use client";

import { useMemo } from "react";

import { useInfiniteLoadsQuery } from "@/features/loads/hooks/use-loads-query";
import { buildLoadDriverFilter } from "@/features/loads/lib/driver-loads-filter";
import { formatShortDate } from "@/features/loads/model/formatters";
import { getLoadStatusInfo } from "@/features/loads/model/status-config";
import type { LoadRow } from "@/features/loads/model/load";
import { loadsLoadsQueryConfig } from "@/shared/api/generated/loads/loads";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { StopCell } from "@/shared/ui/stop-cell";
import { mergeFiltersJson, supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";

/** Board statuses that count as "the driver is on this load right now". */
const ACTIVE_STATUSES = ["assigned", "dispatched", "enroute"] as const;

/**
 * A driver routinely has SEVERAL active loads (one underway, more assigned for
 * later) — "current" is the one closest to the wheels: enroute beats
 * dispatched beats assigned, and within a status the earliest pickup runs
 * first. `created_at` would lie here: the newest row is usually a FUTURE
 * assignment, not the load being driven.
 */
const STATUS_PRIORITY: Record<string, number> = { enroute: 0, dispatched: 1, assigned: 2 };

const pickCurrentLoad = (rows: LoadRow[]): LoadRow | undefined =>
  [...rows].sort((a, b) => {
    const byStatus =
      (STATUS_PRIORITY[a.effectiveStatus] ?? 9) - (STATUS_PRIORITY[b.effectiveStatus] ?? 9);
    if (byStatus !== 0) return byStatus;
    const aPickup = a.pickup?.scheduledDate ?? "9999";
    const bPickup = b.pickup?.scheduledDate ?? "9999";
    return aPickup.localeCompare(bPickup);
  })[0];

/** `label · value` cell of the card's meta row. */
function MetaCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="text-xs text-label-tertiary">{label}</span>
      <span className="truncate text-sm font-medium text-label">{value || "—"}</span>
    </div>
  );
}

/**
 * "Current/Active Load" card atop the driver Trips tab (QF-18): the driver's
 * load whose board status is assigned/dispatched/enroute — newest first when
 * several qualify (a data state, not a normal one). Route + truck/trailer +
 * miles at a glance; the load number links to the load page.
 */
export function DriverActiveLoadCard({ driverUuid }: { driverUuid: string }) {
  const { onOpenLoad } = useEntityDetailUrlOpeners();
  const { data: queryConfig } = useQueryConfig("loads", loadsLoadsQueryConfig);

  const filters = useMemo(() => {
    const driverFilter = buildLoadDriverFilter(driverUuid, queryConfig);
    if (!driverFilter) return undefined;
    const statusFilter = supportsFilter(queryConfig, "effective_status", "$in")
      ? JSON.stringify({ effective_status: { $in: ACTIVE_STATUSES } })
      : undefined;
    return mergeFiltersJson(statusFilter, driverFilter);
  }, [driverUuid, queryConfig]);

  const { data, isLoading } = useInfiniteLoadsQuery({
    filters,
    sort: "created_at:desc",
    // One page is plenty: a driver with 25+ simultaneously active loads is a
    // data problem, not a UI state.
    limit: 25,
    enabled: Boolean(filters),
  });

  const activeRows = data?.rows ?? [];
  const load: LoadRow | undefined = pickCurrentLoad(activeRows);
  const otherActiveCount = load ? activeRows.length - 1 : 0;

  if (isLoading || !filters) {
    return (
      <div className="bg-surface p-3">
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }

  if (!load) {
    return (
      <div className="bg-surface p-3">
        <div className="flex items-center justify-between rounded-xl border border-line bg-surface-card px-4 py-3">
          <span className="text-sm font-medium text-label">Current load</span>
          <span className="text-sm text-label-tertiary">No active load right now</span>
        </div>
      </div>
    );
  }

  const status = getLoadStatusInfo(load.effectiveStatus);

  return (
    <div className="bg-surface p-3">
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-label-secondary">Current load</span>
          <button
            type="button"
            onClick={() => onOpenLoad(load.uuid)}
            className="cursor-pointer text-sm font-medium text-primary underline [text-underline-position:from-font]"
          >
            {load.loadNumber || load.internalId}
          </button>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium"
            style={{ color: status.color }}
          >
            <span
              aria-hidden
              className="size-1.5 rounded-full"
              style={{ backgroundColor: status.color }}
            />
            {status.label}
          </span>
          {otherActiveCount > 0 ? (
            <span className="text-xs text-label-tertiary">
              +{otherActiveCount} more active {otherActiveCount === 1 ? "load" : "loads"} in the
              history below
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_repeat(4,minmax(0,140px))]">
          <StopCell
            tone="pickup"
            order={load.pickup?.order ?? null}
            address={load.pickup?.fullAddress ?? load.pickup?.address ?? null}
            date={formatShortDate(load.pickup?.scheduledDate)}
          />
          <StopCell
            tone="delivery"
            order={load.delivery?.order ?? null}
            address={load.delivery?.fullAddress ?? load.delivery?.address ?? null}
            date={formatShortDate(load.delivery?.scheduledDate)}
          />
          <MetaCell label="Truck" value={load.truckNumber} />
          <MetaCell label="Trailer" value={load.trailerNumber} />
          <MetaCell
            label="Miles"
            value={load.totalMiles != null ? load.totalMiles.toLocaleString() : ""}
          />
          <MetaCell label="Broker" value={load.brokerName} />
        </div>
      </div>
    </div>
  );
}
