"use client";

import { useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";

import type { TrailerRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";
import type { EditTrailerDetailsFormValues } from "@/shared/schemas";
import {
  ConfirmDialog,
  EditFieldRow,
  EditSelectField,
  EditTextField,
  showErrorToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconTrash01, IconTruck01, IconUpload01 } from "@/shared/ui/icons";
import { Form } from "@/shared/ui/components/form";

import {
  useDeleteTrailerImageMutation,
  useUploadTrailerImageMutation,
} from "../../../hooks/use-trailer-mutations";
import { isPoolAsset } from "@/shared/lib";
import { TRAILER_STATUS_CONFIG } from "../../../model";

const STATUS_OPTIONS = TRAILER_STATUS_CONFIG.map((entry) => ({
  value: entry.apiValue,
  label: entry.label,
}));

/** Backend caps uploads at 10MB (413 past it) — say it before the request does. */
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/**
 * The trailer photo manager of the edit panel. Uploads apply immediately (file
 * transfers don't fit the diff-on-Save model); removal asks first.
 *
 * A pool trailer's photo routes answer 409 (no company to file it under) — a
 * data state, not a permission, so the controls stay visible but disabled with
 * the reason beside them.
 */
function TrailerPhotoEditor({ trailer }: { trailer: TrailerRead }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const canUpdate = useCan(PERMISSIONS.TRAILER_UPDATE);
  const isPool = isPoolAsset(trailer);
  const uploadMutation = useUploadTrailerImageMutation();
  const deleteMutation = useDeleteTrailerImageMutation();

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      showErrorToast("The photo is over 10MB — pick a smaller one.");
      return;
    }
    try {
      await uploadMutation.mutateAsync({ uuid: trailer.uuid, image: file });
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleConfirmRemove = async () => {
    try {
      await deleteMutation.mutateAsync(trailer.uuid);
      setConfirmRemove(false);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <div className="relative flex h-[183px] w-full items-center justify-center overflow-hidden rounded-2xl bg-surface-tertiary">
      {trailer.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={trailer.image_url}
          alt={`Trailer ${trailer.trailer_number}`}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <IconTruck01 className="size-10 text-label-tertiary" aria-hidden="true" />
      )}

      {canUpdate && isPool ? (
        <p className="absolute bottom-2 left-2 rounded-md bg-surface/90 px-2 py-1 text-xs/4 font-medium text-label-tertiary">
          In the unassigned pool — assign to a company first
        </p>
      ) : null}

      {canUpdate ? (
        <div className="absolute right-2 bottom-2 flex gap-1.5">
          <Button
            type="button"
            variant="outline"
            className="h-8 bg-surface px-2.5"
            disabled={uploadMutation.isPending || isPool}
            onClick={() => inputRef.current?.click()}
          >
            {uploadMutation.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <IconUpload01 className="size-4" aria-hidden="true" />
            )}
            {trailer.image_url ? "Replace" : "Upload photo"}
          </Button>
          {trailer.image_url ? (
            <Button
              type="button"
              variant="outline"
              className="size-8 bg-surface p-0"
              aria-label="Remove photo"
              disabled={deleteMutation.isPending || isPool}
              onClick={() => setConfirmRemove(true)}
            >
              <IconTrash01 className="size-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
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

      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title="Remove this trailer's photo?"
        description="The photo disappears from the trailer's page for everyone."
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmRemove()}
      />
    </div>
  );
}

/**
 * Sidebar "Trailer details" form of the edit mode — the form-mode counterpart
 * of the sidebar card: the photo manager on top, then the scalar fields. Tags
 * edit in view mode, so they do not appear here.
 */
export function TrailerDetailsEditPanel({
  trailer,
  form,
}: {
  trailer: TrailerRead;
  form: UseFormReturn<EditTrailerDetailsFormValues>;
}) {
  return (
    <section className="flex min-h-full flex-col gap-3 bg-surface px-4 pt-3 pb-4">
      <h3 className="text-lg/6 font-semibold text-label">Trailer details</h3>
      <div className="h-px bg-line" />

      <TrailerPhotoEditor trailer={trailer} />

      <Form {...form}>
        <div className="flex flex-col gap-1.5">
          <EditFieldRow>
            <EditTextField control={form.control} name="trailer_number" label="Trailer number" />
            <EditSelectField
              control={form.control}
              name="status"
              label="Status"
              options={STATUS_OPTIONS}
            />
          </EditFieldRow>
          <EditFieldRow>
            <EditTextField control={form.control} name="make" label="Make" />
            <EditTextField control={form.control} name="model" label="Model" />
          </EditFieldRow>
          <EditFieldRow>
            <EditTextField control={form.control} name="year" label="Year" />
            <EditTextField control={form.control} name="color" label="Color" />
          </EditFieldRow>
          <EditTextField control={form.control} name="vin" label="VIN" />
          <EditFieldRow>
            <EditTextField control={form.control} name="plate_number" label="Plate number" />
            {/* A picker, not free text: the backend takes only a valid
                2-letter code and 422s on anything else. */}
            <EditSelectField
              control={form.control}
              name="state"
              label="Plate state"
              options={US_STATE_OPTIONS}
            />
          </EditFieldRow>
        </div>
      </Form>
    </section>
  );
}
