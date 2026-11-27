"use client";

import { useState, type ReactNode } from "react";

import { TagControl } from "@/entities/tag";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { formatDateTime } from "@/shared/lib/format";
import type { TruckRead } from "@/shared/api/generated/models";
import { AiInsightsCard, DetailSideCardRow, ReportingBoundary } from "@/shared/ui";
import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { IconEye, IconTruck01 } from "@/shared/ui/icons";

import { formatTruckOdometer, truckOdometerSourceLabel } from "../../lib/odometer";
import { useTruckAiSummaryQuery } from "../../hooks";
import { isPoolAsset } from "@/shared/lib";
import { TRUCK_STATUS_CONFIG } from "../../model";

/**
 * "Truck details" sidebar card (Figma 1686:123005): the truck's photo with the
 * status pill floating over it, then the identity fields in a bordered frame.
 * No photo uploaded yet → an icon placeholder in the same frame; upload lives
 * in the edit mode's sidebar panel.
 */
function TruckDetailsCard({ truck }: { truck: TruckRead }) {
  const status = TRUCK_STATUS_CONFIG.find((entry) => entry.apiValue === truck.status);
  const [photoOpen, setPhotoOpen] = useState(false);
  const canUpdate = useCan(PERMISSIONS.TRUCK_UPDATE);

  return (
    <section className="flex flex-col gap-2 bg-surface px-4 pt-3 pb-4">
      <div className="relative flex h-[183px] w-full items-center justify-center overflow-hidden rounded-2xl bg-surface-tertiary">
        {truck.image_url ? (
          <button
            type="button"
            aria-label="View full photo"
            className="group absolute inset-0 cursor-pointer"
            onClick={() => setPhotoOpen(true)}
          >
            {/* Plain <img>: the URL is a permanent public object URL, not a
                next/image-whitelisted domain. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={truck.image_url}
              alt={`Truck ${truck.truck_number}`}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <span className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
              <IconEye className="size-6 text-white" aria-hidden="true" />
            </span>
          </button>
        ) : (
          <IconTruck01 className="size-10 text-label-tertiary" aria-hidden="true" />
        )}
        {status ? (
          <span
            className={cn(
              "pointer-events-none absolute top-2 right-2 flex h-6 items-center rounded-[14px] bg-surface px-3 text-xs/[18px] font-medium",
              status.selectorDotClassName,
            )}
          >
            {status.label}
          </span>
        ) : null}
      </div>

      {truck.image_url ? (
        <Dialog open={photoOpen} onOpenChange={setPhotoOpen}>
          <DialogContent className="max-w-[min(90vw,1100px)] border-none bg-transparent p-0 shadow-none">
            <DialogTitle className="sr-only">Truck {truck.truck_number} photo</DialogTitle>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={truck.image_url}
              alt={`Truck ${truck.truck_number}`}
              className="max-h-[85vh] w-full rounded-2xl object-contain"
            />
          </DialogContent>
        </Dialog>
      ) : null}

      <div className="flex w-full flex-col gap-1.5 rounded-2xl border border-line p-3">
        <DetailSideCardRow label="Truck number :">{truck.truck_number || "---"}</DetailSideCardRow>
        <DetailSideCardRow label="Make :">{truck.make || "---"}</DetailSideCardRow>
        <DetailSideCardRow label="Model :">{truck.model || "---"}</DetailSideCardRow>
        <DetailSideCardRow label="Year :">{truck.year ?? "---"}</DetailSideCardRow>
        <DetailSideCardRow label="VIN :">
          <span className="block truncate" title={truck.vin ?? undefined}>
            {truck.vin || "---"}
          </span>
        </DetailSideCardRow>
        <DetailSideCardRow label="Plate number :">{truck.plate_number || "---"}</DetailSideCardRow>
        <DetailSideCardRow label="Color :">{truck.color || "---"}</DetailSideCardRow>
        <DetailSideCardRow label="Odometer :">
          <span className="flex items-baseline gap-1.5">
            {formatTruckOdometer(truck.current_odometer)}
            {/* Source, and for a hand-entry when it was taken — a stale manual
                reading should not pass for a live one. */}
            {truck.current_odometer_source ? (
              <span
                className="text-label-tertiary text-xs"
                title={
                  truck.odometer_updated_at
                    ? `Updated ${formatDateTime(truck.odometer_updated_at)}`
                    : undefined
                }
              >
                {truckOdometerSourceLabel(truck.current_odometer_source)}
              </span>
            ) : null}
          </span>
        </DetailSideCardRow>
        {/* Drivers live in the Main tab's Assignment card — no duplicate rows here. */}
        <DetailSideCardRow label="Tags:" className="items-start">
          <TagControl ownerType="trucks" ownerUuid={truck.uuid} disabled={!canUpdate} />
        </DetailSideCardRow>
      </div>
    </section>
  );
}

/** The truck's AI briefing — its own component so the query sits behind the
 *  card rather than in the sidebar's own render. A pool truck has no company
 *  to brief about (the route 409s), so nothing is asked and the card says why. */
function TruckAiInsights({ truck }: { truck: TruckRead }) {
  const isPool = isPoolAsset(truck);
  const { data, isLoading, isError } = useTruckAiSummaryQuery(truck.uuid, { enabled: !isPool });
  if (isPool) {
    return <AiInsightsCard>Assign this truck to a company to get AI insights.</AiInsightsCard>;
  }
  return <AiInsightsCard markdown={data ?? null} isLoading={isLoading} isError={isError} />;
}

export type TruckDetailSidebarProps = {
  truck: TruckRead;
  /**
   * The Documents checklist (`RailDocumentsCard` from the document-slots
   * widget), injected from the app layer: a feature may not import a widget.
   */
  documentsSlot?: ReactNode;
};

/**
 * Right sidebar of the truck detail page (Figma 1686:123004) — the Main tab's
 * second column; other tabs render without it. Truck details (the "Main
 * info"), the AI briefing, then the Documents checklist filling the rest of
 * the rail (the candidate rail's card: the truck's document slots, a row opens
 * the slot modal).
 */
export function TruckDetailSidebar({ truck, documentsSlot }: TruckDetailSidebarProps) {
  return (
    <div className="flex min-h-full flex-col gap-1">
      <TruckDetailsCard truck={truck} />
      <TruckAiInsights truck={truck} />
      {documentsSlot ? (
        <ReportingBoundary name="truck-rail-documents" variant="compact" fallbackClassName="h-40">
          {documentsSlot}
        </ReportingBoundary>
      ) : null}
    </div>
  );
}
