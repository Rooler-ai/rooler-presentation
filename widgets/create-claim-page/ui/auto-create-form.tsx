"use client";

import { useCallback, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { safetyKeys } from "@/entities/safety";
import { useCreateClaimAutoMutation } from "@/features/claims";
import { useUploadFiles } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  companyUuidParams,
  useScopeKey,
  useSingleCompanyId,
  useResetOnCompanyChange,
  useTargetCompanyUuid,
} from "@/shared/tenancy";
import {
  CompanyField,
  CreatePageCard,
  CreatePageFooter,
  EditEntityField,
  UploadDropzone,
  setCompanyChoiceError,
  showApiErrorToast,
  useScopedRouter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { showSuccessToast } from "@/shared/ui/toast-helpers";

import {
  AUTO_CLAIM_UNIT_FIELDS,
  autoClaimFormSchema,
  type AutoClaimFormValues,
} from "../model/claim-create-forms";
import { CompanyFirstHint } from "./claim-form-sections";

const DEFAULT_VALUES: AutoClaimFormValues = {
  company_uuid: "",
  files: [],
  first_driver_uuid: "",
  truck_uuid: "",
  trailer_uuid: "",
};

/**
 * Auto Create tab (Figma 2602:49518) — upload the first notice of loss, the
 * carrier letter or a photo of the accident report and let the backend read the
 * claim header off it (`POST /safety/claims/auto`).
 *
 * The driver is optional — a document rarely names one, and the claim page
 * asks for one later. Truck and trailer are overrides rather than inputs: the extraction resolves the unit from a VIN or unit number
 * printed on the page, but only on an unambiguous match, so an operator who
 * already knows it says so here and it wins.
 * Workflow fields — stage, status, fees, contacts — are never guessed from a
 * document; the claim lands with the backend's defaults and is finished on its
 * detail page, which is where this tab sends you.
 *
 * Under several selected companies the company is asked first: the pickers
 * list its drivers and units only, and the extraction matches the document's
 * VIN / unit number inside it (`company_uuid` on the multipart body).
 * `crashUuid` (from "Open a claim" on a crash) rides along as `crash_uuid`.
 */
export function AutoCreateForm({
  switcher,
  onCancel,
  crashUuid = null,
}: {
  switcher: ReactNode;
  onCancel: () => void;
  crashUuid?: string | null;
}) {
  const canCreateClaim = useCan(PERMISSIONS.CLAIM_CREATE);
  const router = useScopedRouter();
  const createClaimAuto = useCreateClaimAutoMutation();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  const singleCompanyId = useSingleCompanyId();
  const form = useForm<AutoClaimFormValues>({
    resolver: zodResolver(autoClaimFormSchema),
    defaultValues: DEFAULT_VALUES,
    mode: "all",
  });
  const { control, handleSubmit, setError, setValue, formState } = form;
  const { isSubmitting, isValid } = formState;
  const companyUuid = useTargetCompanyUuid(useWatch({ control, name: "company_uuid" }) || null);

  // A driver or unit picked for one company is a 400 under another, so the
  // operator's company change (not the field's own preset) empties them.
  useResetOnCompanyChange(form, AUTO_CLAIM_UNIT_FIELDS, "");

  const files = useUploadFiles({
    // `files` is a form value with no input of its own, so nothing revalidates
    // it — without `shouldValidate` the dropzone leaves `isValid` reading
    // whatever the last field touched left behind, and attaching the document
    // after picking the driver never enables Next. No message is rendered for
    // the field, so validating on every change costs nothing.
    onFilesChange: (next) => setValue("files", next, { shouldValidate: true }),
    accept: "application/pdf,image/*",
  });

  const onSubmit = useCallback(
    async (values: AutoClaimFormValues) => {
      try {
        const created = await createClaimAuto.mutateAsync({
          files: files.getValidFiles(),
          first_driver_uuid: values.first_driver_uuid || undefined,
          // Empty means "whatever the document says" — an empty string would be
          // sent as a form field and read as an override to nothing.
          truck_uuid: values.truck_uuid || undefined,
          trailer_uuid: values.trailer_uuid || undefined,
          ...companyUuidParams(values.company_uuid, singleCompanyId),
          crash_uuid: crashUuid ?? undefined,
        });
        if (crashUuid) {
          // The crash now shows its claim, and its file the new matter.
          for (const root of ["crashes", "incident_files"] as const) {
            void queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, root) });
          }
        }

        showSuccessToast("Claim created from the document");
        // Land the operator on the claim, where the fields the extraction does
        // not guess are filled in.
        router.push(`/safety/claims/${created.uuid}`);
      } catch (error: unknown) {
        if (!setCompanyChoiceError(error, setError)) showApiErrorToast(error);
      }
    },
    [createClaimAuto, crashUuid, files, queryClient, router, scopeKey, setError, singleCompanyId],
  );

  return (
    <Form {...form}>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex min-h-0 w-full flex-1 flex-col"
        noValidate
      >
        <CreatePageCard>
          {switcher}

          <div className="flex w-full flex-col gap-1.5">
            <CompanyField variant="floating" />
            <CompanyFirstHint companyUuid={companyUuid} />
            <EditEntityField
              control={control}
              name="first_driver_uuid"
              label="Driver"
              entityType="driver"
              params={{ companyUuid }}
              disabled={!companyUuid}
            />
            <EditEntityField
              control={control}
              name="truck_uuid"
              label="Truck"
              entityType="truck"
              params={{ companyUuid, allowUnavailable: true }}
              disabled={!companyUuid}
            />
            <EditEntityField
              control={control}
              name="trailer_uuid"
              label="Trailer"
              entityType="trailer"
              params={{ companyUuid, allowUnavailable: true }}
              disabled={!companyUuid}
            />

            <UploadDropzone
              files={files}
              title="Add file"
              caption="Select a PDF or a photo of the document, or drag & drop"
            />
          </div>
        </CreatePageCard>

        {canCreateClaim ? (
          <CreatePageFooter
            submitLabel="Next"
            withArrow
            disabled={isSubmitting || !isValid}
            isSubmitting={isSubmitting}
            onCancel={onCancel}
          />
        ) : null}
      </form>
    </Form>
  );
}
