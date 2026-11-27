"use client";

import { useCallback, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  readAlreadyOnFile,
  useCreateInspectionAutoMutation,
  type InspectionLockedField,
} from "@/features/inspection";
import { useUploadFiles } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  autoCreateInspectionFormDefaults,
  type CreateInspectionFormValues,
} from "@/shared/schemas";
import {
  companyUuidParams,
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
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import {
  AUTO_INSPECTION_UNIT_FIELDS,
  autoInspectionFormSchema,
  type AutoInspectionFormValues,
} from "../model/inspection-create-forms";

export interface AutoCreateFormProps {
  switcher: ReactNode;
  onCancel: () => void;
  /** Seed values from the URL — a vehicle tab links here with its unit filled. */
  prefill?: Partial<CreateInspectionFormValues>;
  /** Prefilled fields the host owns; shown disabled. */
  lockedFields?: ReadonlyArray<InspectionLockedField>;
}

/**
 * Auto Create tab — upload the DOT report (a phone photo of the paper copy is
 * the normal case) and let the backend read the inspection off it: the report
 * number, the date, the level, the location and every violation line, with
 * severity, out-of-service state and the fine total computed from those rows.
 *
 * The pickers are overrides, not inputs: the extraction matches the driver by
 * licence number and a unit by VIN or unit number, exactly or not at all — two
 * candidates resolve to nothing rather than a guess, because the wrong answer
 * puts a CSA violation on the wrong person's record. An operator who already
 * knows settles it here, and their answer wins over the document. The driver is
 * required, and so is one of the two units: an inspection is always of someone
 * and something.
 *
 * The load is never required — plenty of inspections happen with no load
 * attached — and travels straight into the same create call when picked.
 *
 * Under several selected companies the company is asked first: the pickers
 * list its drivers and units only, and the report's driver and truck are
 * matched inside it (`company_uuid` on the multipart body).
 */
export function AutoCreateForm({ switcher, onCancel, prefill, lockedFields }: AutoCreateFormProps) {
  const router = useScopedRouter();
  const createAuto = useCreateInspectionAutoMutation();
  const canCreate = useCan(PERMISSIONS.INSPECTION_CREATE);

  const singleCompanyId = useSingleCompanyId();
  const form = useForm<AutoInspectionFormValues>({
    resolver: zodResolver(autoInspectionFormSchema),
    defaultValues: {
      ...autoCreateInspectionFormDefaults,
      company_uuid: "",
      // Only what the endpoint takes, plus the load the PATCH applies; the rest
      // of a host's seed belongs to the manual tab.
      first_driver_uuid: prefill?.first_driver_uuid ?? "",
      truck_uuid: prefill?.truck_uuid ?? "",
      trailer_uuid: prefill?.trailer_uuid ?? "",
      load_uuid: prefill?.load_uuid ?? "",
    },
    mode: "all",
  });
  const { control, handleSubmit, setError, setValue, formState } = form;
  const { isSubmitting, isValid } = formState;
  const companyUuid = useTargetCompanyUuid(useWatch({ control, name: "company_uuid" }) || null);
  // A pinned unit carries its company in on `?target_company=`; switching it
  // would orphan the pin.
  const hintedCompanyUuid = useTargetCompanyUuid();
  const companyLocked = Boolean(lockedFields?.length) && hintedCompanyUuid !== null;

  // A driver or unit picked for one company is a 400 under another, so the
  // operator's company change (not the field's own preset) empties the
  // pickers the host did not pin.
  useResetOnCompanyChange(
    form,
    AUTO_INSPECTION_UNIT_FIELDS.filter((field) => !lockedFields?.includes(field)),
    "",
  );

  const files = useUploadFiles({
    // Always revalidate: the dropzone is not a registered input, so without
    // this the attachment rule stays unchecked and the footer's button reads a
    // stale `isValid` until some other field happens to change.
    onFilesChange: (next) => setValue("files", next, { shouldValidate: true }),
    accept: "application/pdf,image/*",
  });

  const isLocked = (field: InspectionLockedField) => lockedFields?.includes(field) ?? false;
  const isDisabled = (field: InspectionLockedField) => isLocked(field) || !companyUuid;
  // An inspection records the unit that was looked at — one already out with a
  // driver is the normal case, not an unpickable one.
  const unitParams = { companyUuid, allowUnavailable: true };

  const onSubmit = useCallback(
    async (values: AutoInspectionFormValues) => {
      try {
        const created = await createAuto.mutateAsync({
          files: files.getValidFiles(),
          first_driver_uuid: values.first_driver_uuid,
          // Empty means "whatever the report says" (truck/trailer) or "no
          // load" — an empty string would be sent as a form field and read as
          // an override to nothing.
          truck_uuid: values.truck_uuid || undefined,
          trailer_uuid: values.trailer_uuid || undefined,
          load_uuid: values.load_uuid || undefined,
          ...companyUuidParams(values.company_uuid, singleCompanyId),
        });

        showSuccessToast("Inspection created from the report");
        // Land on the inspection: the violation grid the extraction built is
        // worth a read before anyone acts on it.
        router.push(`/safety/inspection/${created.uuid}`);
      } catch (error: unknown) {
        // 409 "Already on file": the report number is on file already. When that
        // row is FMCSA's only, the files joined it — a success; land on it.
        const onFile = readAlreadyOnFile(error);
        if (onFile?.inspectionUuid) {
          const href = `/safety/inspection/${onFile.inspectionUuid}`;
          const report = onFile.reportNumber ? `report ${onFile.reportNumber}` : "the inspection";
          if (onFile.linkedUpload) {
            showSuccessToast(`${onFile.message}: the files were added to ${report}.`);
            router.push(href);
          } else {
            showErrorToast(`${onFile.message}: ${report} is already in Rooler.`, {
              action: { label: "Open", onClick: () => router.push(href) },
            });
          }
          return;
        }
        if (!setCompanyChoiceError(error, setError)) showApiErrorToast(error);
      }
    },
    [createAuto, files, router, setError, singleCompanyId],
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
            <CompanyField variant="floating" disabled={companyLocked} />
            <EditEntityField
              control={control}
              name="first_driver_uuid"
              label="Driver"
              entityType="driver"
              params={{ companyUuid }}
              required
              disabled={isDisabled("first_driver_uuid")}
            />
            <EditEntityField
              control={control}
              name="truck_uuid"
              label="Truck"
              entityType="truck"
              params={unitParams}
              disabled={isDisabled("truck_uuid")}
            />
            <EditEntityField
              control={control}
              name="trailer_uuid"
              label="Trailer"
              entityType="trailer"
              params={unitParams}
              disabled={isDisabled("trailer_uuid")}
            />
            {/* Neither picker carries the required asterisk — only one of them
                is needed — so the rule is spelled out here rather than left to
                a disabled button with no explanation. */}
            <p className="text-xs text-label-secondary">
              A truck or a trailer is required — whichever was inspected.
            </p>
            <EditEntityField
              control={control}
              name="load_uuid"
              label="Load"
              entityType="load"
              params={{ companyUuid }}
              disabled={isDisabled("load_uuid")}
            />

            <UploadDropzone
              files={files}
              title="Add file"
              caption="Select a PDF or a photo of the inspection report, or drag & drop"
            />
          </div>
        </CreatePageCard>

        {canCreate ? (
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
