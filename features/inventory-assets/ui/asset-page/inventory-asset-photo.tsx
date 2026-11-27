"use client";

import { useRef, useState, type ChangeEvent } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconImage01, IconPlus } from "@/shared/ui/icons";

import { useAssetPhotoQuery, useUploadAssetFilesMutation } from "../../hooks/use-asset-files";
import { ASSET_PHOTO_ACCEPT, isDisplayableImage } from "../../model/asset-files";

/**
 * The rail's picture (Figma 6629:150923): the first image in the asset's
 * Photos folder (BAC-521, ask 4 — the choice is the client's), 230px tall with
 * the frame's 16px corners. An asset without one shows a short well with "Add
 * a photo" to whoever may upload, and nothing to whoever may not. The picture
 * is changed where the files live: Documents › Photos (delete the first, the
 * next takes its place).
 */
export function InventoryAssetPhoto({
  assetUuid,
  assetName,
}: {
  assetUuid: string;
  assetName: string;
}) {
  const canRead = useCan(PERMISSIONS.FILE_READ);
  const canAdd = useCan(PERMISSIONS.FILE_CREATE);
  const photoQuery = useAssetPhotoQuery(assetUuid, { enabled: canRead });
  const upload = useUploadAssetFilesMutation();
  const inputRef = useRef<HTMLInputElement>(null);
  // A signed link that stopped answering: the well again, until a fresh link arrives.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);

  if (!canRead) return null;

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // The same file can be picked again after a failure.
    event.target.value = "";
    if (!file) return;
    if (!isDisplayableImage(file.type, file.name)) {
      showErrorToast("Pick a JPG, PNG, WebP or GIF image.");
      return;
    }
    upload.mutate(
      { assetUuid, files: [file] },
      {
        onSuccess: () => showSuccessToast("Photo added"),
        onError: (error) => showApiErrorToast(error, "Couldn't add the photo."),
      },
    );
  };

  const photo = photoQuery.data ?? null;
  const shown = photo && photo.url !== brokenUrl ? photo : null;
  const failed = photoQuery.isError || (photo !== null && shown === null);

  if (photoQuery.isLoading) {
    return (
      <section aria-label="Photo" className="bg-surface p-4">
        <Skeleton className="h-[108px] rounded-2xl" />
      </section>
    );
  }

  if (shown) {
    return (
      <section aria-label="Photo" className="bg-surface p-4">
        {/* Plain <img>: a short-lived signed link to the file store, which next/image has no loader for. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={shown.url}
          alt={`${assetName} — photo`}
          className="h-[230px] w-full rounded-2xl bg-surface-secondary object-cover"
          onError={() => setBrokenUrl(shown.url)}
        />
      </section>
    );
  }

  // Nothing to show and nothing this user could do about it.
  if (!failed && !canAdd) return null;

  return (
    <section aria-label="Photo" className="bg-surface p-4">
      <div className="flex h-[108px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-secondary">
        <p className="flex items-center gap-1.5 text-sm/5 font-medium text-label-tertiary">
          <IconImage01 className="size-4" aria-hidden />
          {failed ? "Couldn’t load the photo." : "No photo yet"}
        </p>
        {failed ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={photoQuery.isFetching}
            onClick={() => {
              setBrokenUrl(null);
              void photoQuery.refetch();
            }}
          >
            Retry
          </Button>
        ) : (
          <>
            <input
              ref={inputRef}
              type="file"
              accept={ASSET_PHOTO_ACCEPT}
              className="sr-only"
              aria-label="Add a photo"
              tabIndex={-1}
              onChange={onPick}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={upload.isPending}
              onClick={() => inputRef.current?.click()}
            >
              <IconPlus className="size-4" aria-hidden />
              {upload.isPending ? "Uploading…" : "Add a photo"}
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
