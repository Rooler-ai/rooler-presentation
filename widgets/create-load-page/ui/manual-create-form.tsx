"use client";

import { useCallback, useState, type ReactNode } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui";
import { liveBoardKeys } from "@/features/live-board/api/query-keys";
import { useCreateLoadMutation } from "@/features/loads/hooks/use-create-load-mutations";
import { CreatePlaceForm } from "@/features/place";
import type { PlaceRead } from "@/shared/api/generated/models";
import {
  sanitizePositiveQuantityInput,
  sanitizeUsdRateInput,
} from "@/shared/lib/quantity-rate-input";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { manualCreateLoadFormSchema, type ManualCreateLoadFormValues } from "@/shared/schemas";
import { useUploadFiles } from "@/shared/hooks";
import {
  CompanyField,
  EditTextField,
  EditTextareaField,
  setCompanyChoiceError,
  UploadDropzone,
} from "@/shared/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { createDefaultWaypoints, useWaypointsState } from "../hooks/use-waypoints-state";
import { mapManualFormToRequest } from "../lib/mappers";
import { BrokerSelectField } from "./broker-select-field";
import { FormCard, FormFooter } from "./form-chrome";
import { LoadDriverField } from "./load-driver-field";
import { WaypointsCard } from "./waypoints-card";

const defaultFormValues: ManualCreateLoadFormValues = {
  company_uuid: "",
  load_number: "",
  commodity: "",
  special_instructions: "",
  weight: "",
  rate: "",
  broker_uuid: "",
  primary_driver_uuid: "",
  waypoints: createDefaultWaypoints(),
  files: [],
};

/** Manual Create tab of the create-load page (Figma 2144:175489). */
export function ManualCreateForm({ switcher }: { switcher: ReactNode }) {
  const canCreateLoad = useCan(PERMISSIONS.LOAD_CREATE);
  const router = useScopedRouter();
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const createLoadMutation = useCreateLoadMutation();

  const form = useForm<ManualCreateLoadFormValues>({
    resolver: zodResolver(manualCreateLoadFormSchema),
    defaultValues: defaultFormValues,
    mode: "all",
  });
  const { control, handleSubmit, setValue, formState } = form;
  const { isSubmitting, isValid, isSubmitted } = formState;

  const {
    waypoints,
    handleAddWaypoint,
    handleRemoveWaypoint,
    updateWaypoint,
    updateWaypointById,
    toggleWaypointOpen,
    handleDragEnd,
  } = useWaypointsState(form);

  const files = useUploadFiles({
    onFilesChange: (next) => setValue("files", next, { shouldValidate: isSubmitted }),
  });

  // "New location" inside a waypoint — remembers which waypoint asked, so the
  // created place lands back in it (same contract as the old drawer).
  const [placeWaypointId, setPlaceWaypointId] = useState<string | null>(null);

  const handlePlaceCreated = useCallback(
    (place: PlaceRead) => {
      if (placeWaypointId) {
        updateWaypointById(placeWaypointId, {
          place_uuid: place.uuid,
          place_label: place.full_address,
        });
      }
      showSuccessToast("Location created successfully");
      setPlaceWaypointId(null);
    },
    [placeWaypointId, updateWaypointById],
  );

  const onSubmit = useCallback(
    async (values: ManualCreateLoadFormValues) => {
      try {
        const validFiles = files.getValidFiles();
        const created = await createLoadMutation.mutateAsync({
          request: { ...mapManualFormToRequest(values), meta: null },
          files: validFiles.length > 0 ? validFiles : undefined,
          companyUuid: values.company_uuid,
        });

        void queryClient.invalidateQueries({ queryKey: liveBoardKeys.all(scopeKey) });
        showSuccessToast("Load created successfully");
        // Land the dispatcher on the load they just created.
        if (created) router.push(`/loads/${created.uuid}`);
      } catch (error: unknown) {
        // Reported by the interceptor / MutationCache — this only decides the
        // feedback: "choose one company" lands on the Company field, the rest toasts.
        if (!setCompanyChoiceError(error, form.setError)) {
          showApiErrorToast(error, "Failed to create the load.");
        }
      }
    },
    [files, createLoadMutation, queryClient, scopeKey, router, form.setError],
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex w-full flex-col">
        <FormCard>
          {switcher}

          {/* First field; renders nothing while one company is selected. */}
          <CompanyField variant="floating" className="w-full" />

          <div className="flex w-full gap-2">
            <EditTextField control={control} name="load_number" label="Load number" required />
            <EditTextField control={control} name="commodity" label="Commodity" />
          </div>
          <div className="flex w-full gap-2">
            <EditTextField
              control={control}
              name="weight"
              label="Weight (lbs)"
              inputMode="decimal"
              sanitize={sanitizePositiveQuantityInput}
            />
            <EditTextField
              control={control}
              name="rate"
              label="Rate ($)"
              inputMode="decimal"
              sanitize={sanitizeUsdRateInput}
            />
          </div>

          <FormField
            control={control}
            name="broker_uuid"
            render={({ field }) => (
              <FormItem className="w-full">
                <FormControl>
                  <BrokerSelectField
                    value={field.value || null}
                    onChange={(uuid) => field.onChange(uuid ?? "")}
                    required
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex w-full">
            <LoadDriverField required />
          </div>

          <div className="flex w-full">
            <EditTextareaField
              control={control}
              name="special_instructions"
              label="Special instructions"
            />
          </div>

          <WaypointsCard
            waypoints={waypoints}
            onAddWaypoint={handleAddWaypoint}
            onToggleWaypoint={toggleWaypointOpen}
            onUpdateWaypoint={updateWaypoint}
            onRemoveWaypoint={handleRemoveWaypoint}
            onDragEnd={handleDragEnd}
            onAddPlace={setPlaceWaypointId}
          />

          <UploadDropzone files={files} />
        </FormCard>

        {canCreateLoad ? (
          <FormFooter disabled={isSubmitting || !isValid} isSubmitting={isSubmitting} />
        ) : null}
      </form>

      <Dialog open={placeWaypointId !== null} onOpenChange={(o) => !o && setPlaceWaypointId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Location</DialogTitle>
            <DialogDescription>Add a new location to your system</DialogDescription>
          </DialogHeader>
          <CreatePlaceForm
            onCancel={() => setPlaceWaypointId(null)}
            onCreated={handlePlaceCreated}
            className="mt-4"
          />
        </DialogContent>
      </Dialog>
    </FormProvider>
  );
}
