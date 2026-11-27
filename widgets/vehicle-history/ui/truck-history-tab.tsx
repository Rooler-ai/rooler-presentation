"use client";

import { useScopeKey } from "@/shared/tenancy";
import { isPoolAsset } from "@/shared/lib";
import { isNotFoundError } from "@/shared/lib/errors";
import {
  trucksKeys,
  useTruckAssignmentsQuery,
  useTruckDetailQuery,
  useTruckVehicleHistoryQuery,
} from "@/features/trucks";

import { CompanyAssignmentsTable } from "./company-assignments-table";
import { VehicleHistoryTab } from "./vehicle-history-tab";

export type TruckHistoryTabProps = {
  truckUuid: string;
};

/**
 * The History tab bound to a truck: its company periods over the driver
 * episodes. The periods are filtered by access, not by the selection, so they
 * render even when the truck itself is a 404 here (it moved to a company that
 * is not selected) — the episodes, which are not, are left out then.
 */
export function TruckHistoryTab({ truckUuid }: TruckHistoryTabProps) {
  const scopeKey = useScopeKey();
  // Already in cache — the page fetched this truck to render its header. Read
  // only: this tab mounts while that fetch holds the "moved" 404, and a mount
  // that retried it would put the query back to pending (no data to keep), the
  // page would show its skeleton and unmount the tab — a loop of 404s.
  const { data: truck, error } = useTruckDetailQuery(truckUuid, { retryOnMount: false });
  const isMoved = isNotFoundError(error);
  const periods = useTruckAssignmentsQuery(truckUuid);
  // This is the full history view, not a sidebar excerpt — ask for more than
  // the hook's sidebar-sized default so a long-lived truck isn't silently cut.
  const { rows, isLoading } = useTruckVehicleHistoryQuery(
    truckUuid,
    { limit: 50 },
    { enabled: !isMoved },
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <CompanyAssignmentsTable
        periods={periods.rows}
        isLoading={periods.isLoading}
        vehicleNoun="truck"
        hasNextPage={periods.hasNext}
        isFetchingNextPage={periods.isFetchingNextPage}
        onLoadMore={() => void periods.fetchNextPage()}
      />
      {isMoved ? null : (
        <VehicleHistoryTab
          title="Driver episodes"
          episodes={rows}
          isLoading={isLoading}
          vehicle="truck"
          vehicleNoun="truck"
          historyKey={trucksKeys.vehicleHistoryAll(scopeKey, truckUuid)}
          isPool={isPoolAsset(truck)}
        />
      )}
    </div>
  );
}
