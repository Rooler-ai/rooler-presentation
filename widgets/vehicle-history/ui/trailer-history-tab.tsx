"use client";

import { useScopeKey } from "@/shared/tenancy";
import { isPoolAsset } from "@/shared/lib";
import { isNotFoundError } from "@/shared/lib/errors";
import {
  trailersKeys,
  useTrailerAssignmentsQuery,
  useTrailerDetailQuery,
  useTrailerVehicleHistoryQuery,
} from "@/features/trailers";

import { CompanyAssignmentsTable } from "./company-assignments-table";
import { VehicleHistoryTab } from "./vehicle-history-tab";

export type TrailerHistoryTabProps = {
  trailerUuid: string;
};

/**
 * The History tab bound to a trailer: its company periods over the driver
 * episodes. The periods are filtered by access, not by the selection, so they
 * render even when the trailer itself is a 404 here (it moved to a company that
 * is not selected) — the episodes, which are not, are left out then.
 */
export function TrailerHistoryTab({ trailerUuid }: TrailerHistoryTabProps) {
  const scopeKey = useScopeKey();
  // Already in cache — the page fetched this trailer to render its header. Read
  // only, as on the truck's tab: a mount that retried the "moved" 404 would put
  // the query back to pending and the page would unmount the tab — a loop.
  const { data: trailer, error } = useTrailerDetailQuery(trailerUuid, { retryOnMount: false });
  const isMoved = isNotFoundError(error);
  const periods = useTrailerAssignmentsQuery(trailerUuid);
  // This is the full history view, not a sidebar excerpt — ask for more than
  // the hook's sidebar-sized default so a long-lived trailer isn't silently cut.
  const { rows, isLoading } = useTrailerVehicleHistoryQuery(
    trailerUuid,
    { limit: 50 },
    { enabled: !isMoved },
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <CompanyAssignmentsTable
        periods={periods.rows}
        isLoading={periods.isLoading}
        vehicleNoun="trailer"
        hasNextPage={periods.hasNext}
        isFetchingNextPage={periods.isFetchingNextPage}
        onLoadMore={() => void periods.fetchNextPage()}
      />
      {isMoved ? null : (
        <VehicleHistoryTab
          title="Driver episodes"
          episodes={rows}
          isLoading={isLoading}
          vehicle="trailer"
          vehicleNoun="trailer"
          historyKey={trailersKeys.vehicleHistoryAll(scopeKey, trailerUuid)}
          isPool={isPoolAsset(trailer)}
        />
      )}
    </div>
  );
}
