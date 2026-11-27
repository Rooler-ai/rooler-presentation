"use client";

import { DetailPageHeader } from "@/shared/ui/detail-page-header";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";

import { useMaintenanceDetailQuery } from "../../hooks/use-maintenance-detail-query";
import { MaintenanceDetailView } from "./maintenance-detail-view";

export interface MaintenanceDetailPageViewProps {
  maintenanceUuid: string;
  /** Back-arrow target: the `?from=` origin, or the maintenance list. */
  backHref: string;
}

/**
 * Maintenance detail page — the full page that replaced the board's detail
 * dialog, on the same route contract as the truck / trailer / fleet-task pages
 * (`/fleet/maintenance/{uuid}?from=…`).
 */
export function MaintenanceDetailPageView({
  maintenanceUuid,
  backHref,
}: MaintenanceDetailPageViewProps) {
  const { data: maintenance, isLoading, isError } = useMaintenanceDetailQuery(maintenanceUuid);

  useBreadcrumbLabel(
    maintenanceUuid,
    maintenance?.maintenance_number != null
      ? `Maintenance #${maintenance.maintenance_number}`
      : null,
  );

  return (
    // The tenant shell pads every page; this frame runs edge to edge so the
    // header spans the full content width, as on the truck and fleet-task pages.
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      {maintenance ? (
        <MaintenanceDetailView maintenance={maintenance} backHref={backHref} />
      ) : (
        <>
          <DetailPageHeader title="Maintenance" backHref={backHref} />
          {isError ? (
            <div className="flex h-64 items-center justify-center text-label-secondary">
              Maintenance not found.
            </div>
          ) : isLoading ? (
            <div className="p-4">
              <DetailSkeleton rows={8} />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
