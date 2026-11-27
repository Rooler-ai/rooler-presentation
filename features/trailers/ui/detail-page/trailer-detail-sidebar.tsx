"use client";

import { useState, type ReactNode } from "react";

import { TagControl } from "@/entities/tag";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import type { TrailerRead } from "@/shared/api/generated/models";
import {
  AiInsightsCard,
  DetailSideCardRow,
  NotesActivityTabs,
  ReportingBoundary,
} from "@/shared/ui";
import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { IconEye, IconTruck01 } from "@/shared/ui/icons";

import { useTrailerAiSummaryQuery } from "../../hooks";
import { isPoolAsset } from "@/shared/lib";
import { TRAILER_STATUS_CONFIG } from "../../model";

/**
 * "Trailer details" sidebar card (Figma 2044:164505): the trailer's photo with
 * the status pill floating over it, then the identity fields in a bordered
 * frame. No photo uploaded yet → an icon placeholder in the same frame.
 */
function TrailerDetailsCard({ trailer }: { trailer: TrailerRead }) {
  const status = TRAILER_STATUS_CONFIG.find((entry) => entry.apiValue === trailer.status);
  const [photoOpen, setPhotoOpen] = useState(false);
  const canUpdate = useCan(PERMISSIONS.TRAILER_UPDATE);

  return (
    <section className="flex flex-col gap-2 bg-surface px-4 pt-3 pb-4">
      <div className="relative flex h-[183px] w-full items-center justify-center overflow-hidden rounded-2xl bg-surface-tertiary">
        {trailer.image_url ? (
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
              src={trailer.image_url}
              alt={`Trailer ${trailer.trailer_number}`}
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

      {trailer.image_url ? (
        <Dialog open={photoOpen} onOpenChange={setPhotoOpen}>
          <DialogContent className="max-w-[min(90vw,1100px)] border-none bg-transparent p-0 shadow-none">
            <DialogTitle className="sr-only">Trailer {trailer.trailer_number} photo</DialogTitle>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={trailer.image_url}
              alt={`Trailer ${trailer.trailer_number}`}
              className="max-h-[85vh] w-full rounded-2xl object-contain"
            />
          </DialogContent>
        </Dialog>
      ) : null}

      <div className="flex w-full flex-col gap-1.5 rounded-2xl border border-line p-3">
        <DetailSideCardRow label="Trailer number :">
          {trailer.trailer_number || "---"}
        </DetailSideCardRow>
        <DetailSideCardRow label="Make :">{trailer.make || "---"}</DetailSideCardRow>
        <DetailSideCardRow label="Model :">{trailer.model || "---"}</DetailSideCardRow>
        <DetailSideCardRow label="Year :">{trailer.year ?? "---"}</DetailSideCardRow>
        <DetailSideCardRow label="VIN :">
          <span className="block truncate" title={trailer.vin ?? undefined}>
            {trailer.vin || "---"}
          </span>
        </DetailSideCardRow>
        <DetailSideCardRow label="Plate number :">
          {trailer.plate_number || "---"}
        </DetailSideCardRow>
        <DetailSideCardRow label="Color :">{trailer.color || "---"}</DetailSideCardRow>
        {/* Drivers live in the Main tab's Assignment card — no duplicate rows here. */}
        <DetailSideCardRow label="Tags:" className="items-start">
          <TagControl ownerType="trailers" ownerUuid={trailer.uuid} disabled={!canUpdate} />
        </DetailSideCardRow>
      </div>
    </section>
  );
}

/** The trailer's AI briefing — its own component so the query sits behind the
 *  card rather than in the sidebar's own render. A pool trailer has no company
 *  to brief about (the route 409s), so nothing is asked and the card says why. */
function TrailerAiInsights({ trailer }: { trailer: TrailerRead }) {
  const isPool = isPoolAsset(trailer);
  const { data, isLoading, isError } = useTrailerAiSummaryQuery(trailer.uuid, {
    enabled: !isPool,
  });
  if (isPool) {
    return <AiInsightsCard>Assign this trailer to a company to get AI insights.</AiInsightsCard>;
  }
  return <AiInsightsCard markdown={data ?? null} isLoading={isLoading} isError={isError} />;
}

export type TrailerDetailSidebarProps = {
  trailer: TrailerRead;
  /**
   * The Documents checklist (`RailDocumentsCard` from the document-slots
   * widget), injected from the app layer: a feature may not import a widget.
   */
  documentsSlot?: ReactNode;
};

/**
 * Right sidebar of the trailer detail page (Figma 2044:164505) — the Main tab's
 * second column; other tabs render without it. Trailer details, the AI
 * briefing, the Documents checklist (the truck rail's card over the trailer's
 * document slots; a row opens the slot modal), then the Activity / Notes
 * switcher until trailers get their own Activity tab.
 */
export function TrailerDetailSidebar({ trailer, documentsSlot }: TrailerDetailSidebarProps) {
  return (
    <div className="flex flex-col gap-1">
      <TrailerDetailsCard trailer={trailer} />
      <TrailerAiInsights trailer={trailer} />
      {documentsSlot ? (
        <ReportingBoundary name="trailer-rail-documents" variant="compact" fallbackClassName="h-40">
          {documentsSlot}
        </ReportingBoundary>
      ) : null}
      <NotesActivityTabs
        ownerUuid={trailer.uuid}
        ownerType="trailers"
        className="flex-1 bg-surface px-4 pt-3 pb-4"
      />
    </div>
  );
}
