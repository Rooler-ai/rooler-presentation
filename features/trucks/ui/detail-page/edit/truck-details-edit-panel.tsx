"use client";

import { useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";

import type { TruckRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import type { EditTruckDetailsFormValues } from "@/shared/schemas";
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
  useDeleteTruckImageMutation,
  useUploadTruckImageMutation,
} from "../../../hooks/use-truck-mutations";
import { TRUCK_STATUS_CONFIG } from "../../../model";

const STATUS_OPTIONS = TRUCK_STATUS_CONFIG.map((entry) => ({
  value: entry.apiValue,
  label: entry.label,
}));

/** Backend caps uploads at 10MB (413 past it) — say it before the request does. */
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/**
 * The truck photo manager of the edit panel. Uploads apply immediately (file
 * transfers don't fit the diff-on-Save model); removal asks first.
 */
function TruckPhotoEditor({ truck }: { truck: TruckRead }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const canUpdate = useCan(PERMISSIONS.TRUCK_UPDATE);
  const uploadMutation = useUploadTruckImageMutation();
  const deleteMutation = useDeleteTruckImageMutation();

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      showErrorToast("The photo is over 10MB — pick a smaller one.");
      return;
    }
    try {
      await uploadMutation.mutateAsync({ uuid: truck.uuid, image: file });
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleConfirmRemove = async () => {
    try {
      await deleteMutation.mutateAsync(truck.uuid);
      setConfirmRemove(false);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <div className="relative flex h-[183px] w-full items-center justify-center overflow-hidden rounded-2xl bg-surface-tertiary">
      {truck.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={truck.image_url}
          alt={`Truck ${truck.truck_number}`}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <IconTruck01 className="size-10 text-label-tertiary" aria-hidden="true" />
      )}

      {canUpdate ? (
        <div className="absolute right-2 bottom-2 flex gap-1.5">
          <Button
            type="button"
            variant="outline"
            className="h-8 bg-surface px-2.5"
            disabled={uploadMutation.isPending}
            onClick={() => inputRef.current?.click()}
          >
            {uploadMutation.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <IconUpload01 className="size-4" aria-hidden="true" />
            )}
            {truck.image_url ? "Replace" : "Upload photo"}
          </Button>
          {truck.image_url ? (
            <Button
              type="button"
              variant="outline"
              className="size-8 bg-surface p-0"
              aria-label="Remove photo"
              disabled={deleteMutation.isPending}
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
        title="Remove this truck's photo?"
        description="The photo disappears from the truck's page for everyone."
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmRemove()}
      />
    </div>
  );
}

/**
 * Sidebar "Truck details" form of the edit mode — the form-mode counterpart of
 * the sidebar card: the photo manager on top, then the scalar fields. Drivers
 * are assigned elsewhere and tags edit in view mode, so neither appears here.
 */
export function TruckDetailsEditPanel({
  truck,
  form,
}: {
  truck: TruckRead;
  form: UseFormReturn<EditTruckDetailsFormValues>;
}) {
  return (
    <section className="flex min-h-full flex-col gap-3 bg-surface px-4 pt-3 pb-4">
      <h3 className="text-lg/6 font-semibold text-label">Truck details</h3>
      <div className="h-px bg-line" />

      <TruckPhotoEditor truck={truck} />

      <Form {...form}>
        <div className="flex flex-col gap-1.5">
          <EditFieldRow>
            <EditTextField control={form.control} name="truck_number" label="Truck number" />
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
          <EditTextField control={form.control} name="plate_number" label="Plate number" />
        </div>
      </Form>
    </section>
  );
}
