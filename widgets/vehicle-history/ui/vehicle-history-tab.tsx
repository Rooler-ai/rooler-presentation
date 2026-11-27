"use client";

import { useRef, useState } from "react";

import { assignmentMiles, formatAssignmentMile } from "@/shared/lib";
import {
  useDeleteVehicleHistoryPhotoMutation,
  useUploadVehicleHistoryPhotoMutation,
} from "@/shared/hooks/use-vehicle-history-photo-mutations";
import type { QueryKey } from "@tanstack/react-query";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import type {
  VehicleAssignmentRead,
  VehicleHistoryPhotoRead,
  VehiclePhotoStage,
} from "@/shared/api/generated/models";
import { ConfirmDialog, showDeleteErrorToast, showErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconTrash01, IconUpload01 } from "@/shared/ui/icons";

/** The design writes an absent value as a bare dash, not an em-dash. */
const EMPTY = "-";

/**
 * Episodes are keyed by uuid; the design's "ID" column is placeholder text
 * (the same `2309` on every row), and the API carries no short identifier, so
 * the uuid's leading segment stands in for it — enough to tell two episodes
 * apart and to quote in a bug report. The full uuid rides along as a tooltip.
 */
const episodeId = (episode: VehicleAssignmentRead) => episode.uuid.split("-")[0]?.toUpperCase();

/**
 * One `label : value` line of the episode's detail column. `title` carries the
 * untruncated text for values the cell may clip (a long note, the full uuid).
 */
function EpisodeField({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div className="flex w-full items-center gap-4">
      <span className="w-[172px] shrink-0 text-sm/5 font-medium text-label-secondary">
        {label} :
      </span>
      <span className="min-w-0 truncate text-sm/5 font-medium text-label" title={title ?? value}>
        {value}
      </span>
    </div>
  );
}

/** Backend caps uploads at 10MB (413 past it) — say it before the request does. */
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const STAGE_LABEL: Record<VehiclePhotoStage, string> = {
  pickup: "pick-up",
  dropoff: "drop-off",
};

/**
 * A pickup / drop-off condition-photo cell of one episode: the stage's
 * thumbnails (click → full-size lightbox, hover → remove behind a confirm),
 * plus the per-stage upload. Both photo endpoints return the full updated
 * episode, which the mutations swap into the cached history pages — no refetch.
 */
function EpisodePhotos({
  historyKey,
  episode,
  stage,
  canEdit,
}: {
  historyKey: QueryKey;
  episode: VehicleAssignmentRead;
  stage: VehiclePhotoStage;
  /** Upload / remove are writes on the vehicle — see `VehicleHistoryTab`. */
  canEdit: boolean;
}) {
  const photos = (stage === "pickup" ? episode.pickup_photos : episode.dropoff_photos) ?? [];
  const label = STAGE_LABEL[stage];

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<VehicleHistoryPhotoRead | null>(null);
  const [pendingDelete, setPendingDelete] = useState<VehicleHistoryPhotoRead | null>(null);
  const uploadMutation = useUploadVehicleHistoryPhotoMutation(historyKey);
  const deleteMutation = useDeleteVehicleHistoryPhotoMutation(historyKey);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      showErrorToast("The photo is over 10MB — pick a smaller one.");
      return;
    }
    try {
      await uploadMutation.mutateAsync({ historyUuid: episode.uuid, stage, image: file });
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteMutation.mutateAsync({
        historyUuid: episode.uuid,
        photoUuid: pendingDelete.uuid,
      });
      setPendingDelete(null);
    } catch (error: unknown) {
      showDeleteErrorToast(error, "Couldn't delete the photo. Please try again.");
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 border-r border-line p-3 last:border-r-0">
      {photos.length === 0 ? (
        <p className="flex flex-1 items-center justify-center text-center text-sm/5 font-medium text-label-tertiary">
          No {label} photos
        </p>
      ) : (
        <div className="flex flex-1 flex-wrap content-start gap-2">
          {photos.map((photo) => (
            <div key={photo.uuid} className="group relative size-20 overflow-hidden rounded-lg">
              <button
                type="button"
                aria-label={`View ${label} photo full size`}
                className="absolute inset-0 cursor-pointer"
                onClick={() => setPreview(photo)}
              >
                {/* Plain <img>: the URL is a permanent public object URL, not a
                    next/image-whitelisted domain. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={`${label} photo`}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </button>
              {canEdit ? (
                <Button
                  type="button"
                  variant="outline"
                  className="absolute top-1 right-1 size-6 bg-surface p-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                  aria-label={`Remove ${label} photo`}
                  onClick={() => setPendingDelete(photo)}
                >
                  <IconTrash01 className="size-3.5" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {canEdit ? (
        <Button
          type="button"
          variant="outline"
          className="h-8 self-center px-2.5"
          disabled={uploadMutation.isPending}
          onClick={() => inputRef.current?.click()}
        >
          {uploadMutation.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <IconUpload01 className="size-4" aria-hidden="true" />
          )}
          Add photo
        </Button>
      ) : null}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          void handleFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      <Dialog open={preview !== null} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-w-[min(90vw,1100px)] border-none bg-transparent p-0 shadow-none">
          <DialogTitle className="sr-only">Full-size {label} photo</DialogTitle>
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview.url}
              alt={`${label} photo`}
              className="max-h-[85vh] w-full rounded-2xl object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Remove this ${label} photo?`}
        description="The photo disappears from the episode for everyone."
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export type VehicleHistoryTabProps = {
  episodes: VehicleAssignmentRead[];
  isLoading?: boolean;
  /** Which vehicle this is — picks the interim RBAC permission for photos. */
  vehicle: "truck" | "trailer";
  /** Reads "This truck/trailer has never been assigned to a driver." */
  vehicleNoun: string;
  /** Cache prefix the photo mutations seed the updated episode into. */
  historyKey: QueryKey;
  /**
   * The vehicle is in the organization's unassigned pool: it has no company a
   * driver could run it for, so an empty history is expected, not a gap.
   */
  isPool?: boolean;
  /**
   * Heading over the episodes — set where the tab also lists company periods,
   * so a driver episode is never read as one of those.
   */
  title?: string;
};

/**
 * History tab of a vehicle detail page (Figma 1795:129017 for trucks,
 * 2044:166930 for trailers — the same frame): every assignment episode this
 * vehicle has been through, newest first — a numbered row per episode carrying
 * the driver who ran it, the pickup → drop-off dates and the odometer at each
 * end, beside the photos taken at hand-over.
 *
 * The episodes are fetched by the per-vehicle binding, not here: each vehicle
 * has its own `/vehicle-history` route.
 *
 * The driver detail page shows the same episodes from the other side
 * (`DriverAssignmentHistory`), as a timeline rather than a grid.
 */
export function VehicleHistoryTab({
  episodes,
  isLoading = false,
  vehicle,
  vehicleNoun,
  historyKey,
  isPool = false,
  title,
}: VehicleHistoryTabProps) {
  // (docs/audit-rbac-2026-08-26.md §3); the vehicle's own `update` stands in.
  const canEdit = useCan(
    vehicle === "truck" ? PERMISSIONS.TRUCK_UPDATE : PERMISSIONS.TRAILER_UPDATE,
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 bg-surface p-3">
      {title ? <h3 className="text-lg/6 font-semibold text-label">{title}</h3> : null}
      {isLoading ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[212px] w-full rounded-xl" />
          ))}
        </div>
      ) : episodes.length === 0 ? (
        <p className="py-6 text-center text-sm text-label-secondary">
          {isPool
            ? `This ${vehicleNoun} is in the unassigned pool — no driver episodes.`
            : `This ${vehicleNoun} has never been assigned to a driver.`}
        </p>
      ) : (
        // One bordered card, episodes divided by hairlines — the row itself
        // carries the bottom border so the last one closes on the card's edge.
        <ol className="overflow-clip rounded-xl border border-line">
          {episodes.map((episode, index) => {
            const difference = formatAssignmentMile(assignmentMiles(episode));

            return (
              <li
                key={episode.uuid}
                className="flex items-stretch border-b border-line last:border-b-0"
              >
                <div className="flex w-10 shrink-0 items-center justify-center border-r border-line p-2.5 text-base/[22px] font-semibold text-label">
                  {index + 1}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1 border-r border-line p-3">
                  <EpisodeField
                    label="ID"
                    value={episodeId(episode) ?? EMPTY}
                    title={episode.uuid}
                  />
                  <EpisodeField label="Driver name" value={episode.driver?.full_name || EMPTY} />
                  <EpisodeField label="Pick up date" value={episode.pickup_date || EMPTY} />
                  <EpisodeField
                    label="Drop off date"
                    // An open episode has no drop-off yet — say so rather than
                    // leaving it indistinguishable from a missing reading.
                    value={episode.is_active ? "Present" : episode.drop_off_date || EMPTY}
                  />
                  <EpisodeField
                    label="Pick up mileage"
                    value={formatAssignmentMile(episode.pickup_mile) ?? EMPTY}
                  />
                  <EpisodeField
                    label="Drop off mileage"
                    value={formatAssignmentMile(episode.drop_off_mile) ?? EMPTY}
                  />
                  <EpisodeField label="Difference" value={difference ?? EMPTY} />
                  <EpisodeField label="Notes" value={episode.note || EMPTY} />
                </div>

                <EpisodePhotos
                  historyKey={historyKey}
                  episode={episode}
                  stage="pickup"
                  canEdit={canEdit}
                />
                <EpisodePhotos
                  historyKey={historyKey}
                  episode={episode}
                  stage="dropoff"
                  canEdit={canEdit}
                />
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
