"use client";

import { viewStoredFile } from "@/entities/document-slots";
import type { ReportPhoto } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconImage01 } from "@/shared/ui/icons";

/**
 * Open one photo in a new tab (`GET /file-manager/files/{uuid}/url`). Called
 * straight from the click, so the browser lets the tab open.
 */
const openPhoto = (photo: ReportPhoto) => {
  void viewStoredFile(photo.uuid).catch((error: unknown) => {
    logger.captureException(error, { source: "inventory-assets.report-photo" });
    showApiErrorToast(error, `Couldn't open ${photo.filename}.`);
  });
};

const triggerClass =
  "inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface-secondary px-3 text-sm font-medium text-label tabular-nums outline-none hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

/**
 * A report's photos cell: how many the driver attached; one opens straight
 * away, several open a list of their file names. The link needs `file:read` —
 * without it the count shows, the control is off and says why.
 */
export function InventoryReportPhotos({ photos }: { photos: ReportPhoto[] }) {
  const canReadFiles = useCan(PERMISSIONS.FILE_READ);
  if (photos.length === 0) return <span className="text-label-tertiary">—</span>;

  const label = `${photos.length} photo${photos.length === 1 ? "" : "s"}`;
  if (!canReadFiles) {
    return (
      <span title="Opening photos needs permission to read files." className="inline-flex">
        <button type="button" className={triggerClass} disabled>
          <IconImage01 className="size-4" aria-hidden />
          {photos.length}
        </button>
      </span>
    );
  }

  const [only] = photos;
  if (photos.length === 1 && only) {
    return (
      <button
        type="button"
        className={triggerClass}
        aria-label={`Open ${only.filename}`}
        title={only.filename}
        onClick={(event) => {
          event.stopPropagation();
          openPhoto(only);
        }}
      >
        <IconImage01 className="size-4" aria-hidden />1
      </button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={triggerClass}
          aria-label={`Open the ${label}`}
          onClick={(event) => event.stopPropagation()}
        >
          <IconImage01 className="size-4" aria-hidden />
          {photos.length}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" onClick={(event) => event.stopPropagation()}>
        {photos.map((photo) => (
          <DropdownMenuItem key={photo.uuid} onSelect={() => openPhoto(photo)}>
            <IconImage01 className="size-4" aria-hidden />
            <span className="max-w-[240px] truncate">{photo.filename}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
