"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { useScopeKey } from "@/shared/tenancy";
import { driversKeys } from "@/features/drivers/api";
import { useDriverDetailQuery } from "@/features/drivers/hooks";
import { useMakeTripActiveMutation } from "@/features/loads/hooks";
import { useInfiniteLoadsQuery } from "@/features/loads/hooks/use-loads-query";
import { buildLoadDriverFilter } from "@/features/loads/lib/driver-loads-filter";
import type { LoadRow } from "@/features/loads/model/load";
import { useLoadsRealtime } from "@/features/loads/realtime/use-loads-realtime";
import { getLoadColumns } from "@/features/loads/ui/columns";
import { loadsLoadsQueryConfig } from "@/shared/api/generated/loads/loads";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { copyToClipboardWithToast, ConfirmDialog } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { DetailPageSection } from "@/shared/ui/detail";
import { IconArrowNarrowUpRight, IconRefreshCw } from "@/shared/ui/icons";
import {
  QueryFilterButton,
  activeFieldCount,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  type FilterRule,
} from "@/shared/ui/query-filters";

import { DriverActiveLoadCard } from "./driver-active-load-card";
import { RedirectDriverDialog, type RedirectDriverTarget } from "./redirect-driver-dialog";

const PAGE_SIZE = 25;

/**
 * Trips tab of the driver detail page (QF-18): the driver's Current/Active
 * Load at a glance, then the full trip history — every load whose trip carried
 * this driver (primary or co-driver), newest first, with the load-board
 * columns and infinite scroll.
 */
export function DriverTripsTab({ driverUuid }: { driverUuid: string }) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  useLoadsRealtime(scopeKey);

  const { data: driver } = useDriverDetailQuery(driverUuid);
  const makeTripActiveMutation = useMakeTripActiveMutation();
  const canUpdateTrip = useCan(PERMISSIONS.TRIP_UPDATE);
  const canUpdateDriver = useCan(PERMISSIONS.DRIVER_UPDATE);
  const [promoteTarget, setPromoteTarget] = useState<LoadRow | null>(null);
  const [redirectTarget, setRedirectTarget] = useState<RedirectDriverTarget | null>(null);

  const invalidateDriver = () =>
    queryClient.invalidateQueries({ queryKey: driversKeys.detail(scopeKey, driverUuid) });

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "loads",
    loadsLoadsQueryConfig,
  );
  // Local rules, not URL-synced — the page's `?filters=` belongs to other tabs.
  const [rules, setRules] = useState<FilterRule[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // The driver clause comes from query-config; until it resolves the query
  // stays disabled — an unscoped call would list the whole company board.
  const driverFilter = useMemo(
    () => buildLoadDriverFilter(driverUuid, queryConfig),
    [driverUuid, queryConfig],
  );
  const filters = useMemo(
    () => mergeFiltersJson(driverFilter, rulesToFiltersParam(rules, queryConfig)),
    [driverFilter, rules, queryConfig],
  );

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteLoadsQuery({
    filters,
    sort: "created_at:desc",
    limit: PAGE_SIZE,
    enabled: Boolean(driverFilter),
  });

  const rows = useMemo(() => data?.rows ?? [], [data?.rows]);

  const { onOpenLoad, onOpenBroker, truckPageHref, onOpenTrailer } = useEntityDetailUrlOpeners();
  const columns = useMemo(
    () =>
      getLoadColumns({
        onOpenLoad,
        onOpenBroker,
        truckPageHref,
        onOpenTrailer,
        onCopyText: (text, title) => copyToClipboardWithToast(text, title),
      }) as ColumnDef<LoadRow, unknown>[],
    [onOpenLoad, onOpenBroker, truckPageHref, onOpenTrailer],
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary">
      <DriverActiveLoadCard driverUuid={driverUuid} />

      <DetailPageSection title="Trip History">
        <div className="flex min-h-0 flex-col">
          <DataGridTable
            tableId="driver-trips-history"
            autoHeight
            toolbarVariant="bar"
            compactLayout
            unclippedToolbar
            columns={columns}
            data={rows}
            getRowId={(row) => row.id}
            isLoading={isLoading || isConfigLoading}
            fetchNextPage={() => void fetchNextPage()}
            hasNextPage={Boolean(hasNextPage)}
            isFetchingNextPage={isFetchingNextPage}
            onRowClick={(row) => onOpenLoad(row.uuid)}
            enableSelection
            bulkActions={(selected) => [
              {
                key: "make-active",
                label: "Promote to current",
                icon: <IconArrowNarrowUpRight className="size-4" aria-hidden="true" />,
                disabled:
                  !canUpdateTrip || selected.length !== 1 || makeTripActiveMutation.isPending,
                onClick: () => setPromoteTarget(selected[0] ?? null),
              },
              {
                key: "redirect",
                label: "Redirect driver here",
                icon: <IconRefreshCw className="size-4" aria-hidden="true" />,
                disabled: !canUpdateDriver || selected.length !== 1 || !driver?.current_load,
                onClick: () => {
                  const row = selected[0];
                  if (!row || !driver?.current_load) return;
                  setRedirectTarget({
                    driverUuid,
                    fromLoadUuid: driver.current_load.uuid,
                    fromLoadNumber: driver.current_load.load_number,
                    toLoadUuid: row.uuid,
                    toLoadNumber: row.loadNumber || row.internalId,
                  });
                },
              },
            ]}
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
            renderBeforeBody={
              <>
                <QueryFilterError
                  isError={isListError}
                  error={listError}
                  fallback="Failed to load loads"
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
            emptyState={
              <p className="py-8 text-center text-sm text-label-tertiary">
                No trips for this driver yet.
              </p>
            }
          />
        </div>
      </DetailPageSection>

      <ConfirmDialog
        open={promoteTarget !== null}
        onOpenChange={(next) => {
          if (!next) setPromoteTarget(null);
        }}
        variant="default"
        title="Promote to current load?"
        description={
          promoteTarget
            ? `Dispatches ${promoteTarget.loadNumber || promoteTarget.internalId} now. If the driver already has something dispatched, that trip goes back to reserved.`
            : null
        }
        confirmLabel="Promote"
        pendingLabel="Promoting…"
        isPending={makeTripActiveMutation.isPending}
        onConfirm={() => {
          if (!promoteTarget) return;
          makeTripActiveMutation.mutate(promoteTarget.uuid, {
            onSuccess: () => {
              setPromoteTarget(null);
              invalidateDriver();
            },
          });
        }}
      />

      <RedirectDriverDialog
        target={redirectTarget}
        onOpenChange={(next) => {
          if (!next) setRedirectTarget(null);
        }}
        onSuccess={invalidateDriver}
      />
    </div>
  );
}
