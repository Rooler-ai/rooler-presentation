"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useController, useForm, useWatch, type Resolver } from "react-hook-form";

import { LICENSE_KIND_LABELS, useDriverLicenseKind, type ReadUploads } from "@/entities/safety";
import type { MvrEntryRead, MvrExtractRead } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";
import {
  MVR_CHECK_KEYS,
  MVR_REPORT_STATE_LICENSING,
  mvrEntryFormSchema,
  type MvrConvictionRowValues,
  type MvrEntryFormValues,
} from "@/shared/schemas";
import { useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import {
  CompanyField,
  CreatePageCard,
  CreatePageFooter,
  EditDateField,
  EditEntityField,
  EditSelectField,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormField } from "@/shared/ui/components/form";

import { useEnterMvrMutation } from "../hooks/use-enter-mvr";
import {
  mvrEntryFormDefaults,
  mvrFormValuesToEntry,
  mvrLicenseKindDefault,
} from "../model/mvr-entry";
import { MvrConvictionRows } from "./mvr-conviction-rows";
import { MvrReportFile } from "./mvr-report-file";
import { MvrShownPanel } from "./mvr-read-result";

/** What a saved MVR entry did, with the rows as sent (the response points at them by index). */
export interface MvrSaved {
  result: MvrEntryRead;
  convictions: MvrConvictionRowValues[];
}

const LICENSE_STATUS_OPTIONS = [
  { value: "not_stated", label: "Not checked on this MVR" },
  { value: "valid", label: "Valid" },
  { value: "not_valid", label: "Not valid" },
];

const LICENSE_KIND_OPTIONS = [
  { value: "unset", label: "Don't record it" },
  { value: "cdl", label: LICENSE_KIND_LABELS.cdl },
  { value: "regular", label: LICENSE_KIND_LABELS.regular },
];

const REPORT_STATE_OPTIONS = [
  { value: MVR_REPORT_STATE_LICENSING, label: "The licensing state" },
  ...US_STATE_OPTIONS,
];

/** The four boxes a clean MVR needs (counsel Q8), in plain words. */
const CHECK_LABELS: Record<(typeof MVR_CHECK_KEYS)[number], string> = {
  license_valid: "The license is valid",
  class_and_endorsements: "The class and endorsements are intact",
  medical_current: "The medical certification is current",
  no_withdrawals: "No suspension or other withdrawal is active",
};

/**
 * "Enter convictions from an MVR" (handoff safety 14 §0 + §4,
 * `POST /safety/citations/from-mvr`) on a create page's card: the driver, the
 * MVR file (uploaded on pick), its date and state, the license kind it shows
 * (CDL or regular — recorded on the driver), what it says about the license
 * (valid releases served holds and needs the four checks; not valid holds
 * again the releases made on a state letter) and the convictions it lists
 * (may be none). `switcher` and `before` sit at the top of the card (the
 * Auto / Manual pills, or the Auto tab's read result over the values it
 * filled, `defaultValues`); `shown` is what that read saw about the license,
 * drawn next to the checks for the driver it was read for (`readFor`).
 * `uploads` is the read's stored file, kept on a successful save, which hands
 * `onSaved` what Rooler did with each conviction.
 */
export function MvrEntryForm({
  switcher,
  before,
  defaultValues,
  shown,
  readFor,
  uploads,
  onSaved,
  onCancel,
}: {
  switcher?: ReactNode;
  before?: ReactNode;
  defaultValues?: MvrEntryFormValues;
  shown?: MvrExtractRead["shown"];
  readFor?: string;
  uploads?: ReadUploads;
  onSaved: (saved: MvrSaved) => void;
  onCancel: () => void;
}) {
  const singleCompanyId = useSingleCompanyId();
  const requireCompany = !singleCompanyId;
  const schema = useMemo(() => mvrEntryFormSchema(requireCompany), [requireCompany]);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const form = useForm<MvrEntryFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<MvrEntryFormValues>,
    defaultValues: defaultValues ?? mvrEntryFormDefaults(),
  });
  const driverUuid = useWatch({ control: form.control, name: "driver_uuid" });
  const licenseStatus = useWatch({ control: form.control, name: "license_status" });
  const reportFile = useController({ control: form.control, name: "report_file_uuid" });
  const reportFileError = form.formState.errors.report_file_uuid?.message;

  // A file uploaded for one driver never goes with another: a new driver drops it.
  const fileDriver = useRef(driverUuid);
  useEffect(() => {
    if (fileDriver.current === driverUuid) return;
    fileDriver.current = driverUuid;
    if (form.getValues("report_file_uuid")) form.setValue("report_file_uuid", "");
    // Rows read off the last driver's MVR aren't this driver's: drop them (typed rows stay).
    const convictions = form.getValues("convictions");
    const typed = convictions.filter((row) => !row.from_read);
    if (typed.length !== convictions.length) form.setValue("convictions", typed);
    // The license kind picked for the last driver isn't this one's: start over
    // (the effect below pre-selects this driver's recorded / suggested kind).
    form.resetField("license_kind", { defaultValue: "unset" });
  }, [driverUuid, form]);

  // The license kind starts on what's recorded, else the backend's suggestion
  // from the endorsements (never the class) — until the person picks one, or
  // the read already said what the MVR shows.
  const licenseKind = useDriverLicenseKind(driverUuid || null);
  useEffect(() => {
    if (!licenseKind.data || form.getFieldState("license_kind").isDirty) return;
    if (form.getValues("license_kind") !== "unset") return;
    form.setValue("license_kind", mvrLicenseKindDefault(licenseKind.data));
  }, [licenseKind.data, form]);

  const enter = useEnterMvrMutation();
  const pending = enter.isPending;
  const busy = pending || uploading;
  const shownHere = shown && readFor === driverUuid ? shown : undefined;

  const onSubmit = form.handleSubmit(async (values) => {
    if (uploading) return;
    setFormError(null);
    const body = withCompanyUuid(
      mvrFormValuesToEntry(values),
      values.company_uuid,
      singleCompanyId,
    );
    try {
      const result = await enter.mutateAsync(body);
      uploads?.keep();
      showSuccessToast("MVR saved.");
      onSaved({ result, convictions: values.convictions });
    } catch (error) {
      if (setCompanyChoiceError(error, form.setError)) return;
      if (httpStatusOf(error) === 422) {
        // "That driver isn't in this company." / "Give the MVR's date and attach it." /
        // "The MVR must come from the licensing state (TX)." / the four checks.
        setFormError(getApiErrorMessage(error, "Check the MVR details."));
        return;
      }
      showApiErrorToast(error, "Couldn't save the MVR.");
    }
  });

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex min-h-0 w-full flex-1 flex-col"
      >
        <CreatePageCard>
          {switcher}
          {before}
          <div className="flex w-full flex-col gap-4">
            <div className="flex flex-col gap-2">
              <CompanyField variant="floating" disabled={busy} />
              <EditEntityField
                control={form.control}
                name="driver_uuid"
                label="Driver"
                entityType="driver"
                required
                disabled={busy}
                onSelect={(option) => {
                  // Under several companies, the driver's own company is the likely one.
                  const company = option?.company?.uuid;
                  if (requireCompany && company && !form.getValues("company_uuid")) {
                    form.setValue("company_uuid", company, { shouldValidate: true });
                  }
                }}
              />
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold text-label">The MVR</p>
              <MvrReportFile
                driverUuid={driverUuid}
                value={reportFile.field.value}
                onChange={(uuid) =>
                  form.setValue("report_file_uuid", uuid, {
                    shouldDirty: true,
                    shouldValidate: form.formState.isSubmitted,
                  })
                }
                onUploadingChange={setUploading}
                disabled={pending}
              />
              {reportFileError ? (
                <p role="alert" className="text-[13px]/5 text-accent-red">
                  {reportFileError}
                </p>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <EditDateField
                  control={form.control}
                  name="report_on"
                  label="MVR date"
                  disabled={busy}
                />
                <EditSelectField
                  control={form.control}
                  name="report_state"
                  label="MVR from (default: the licensing state)"
                  options={REPORT_STATE_OPTIONS}
                  disabled={busy}
                />
              </div>
              <EditSelectField
                control={form.control}
                name="license_kind"
                label="The license on the MVR"
                options={LICENSE_KIND_OPTIONS}
                disabled={busy}
              />
              <p className="text-[13px]/5 text-label-secondary">
                Go by what the MVR says, not the class: some states issue a regular Class A or B
                license.
              </p>
              <EditSelectField
                control={form.control}
                name="license_status"
                label="The MVR shows the license"
                options={LICENSE_STATUS_OPTIONS}
                disabled={busy}
              />
              <p className="text-[13px]/5 text-label-secondary">
                {licenseStatus === "valid"
                  ? "Releases disqualifications and license actions that ended before the MVR's date. Needs the file, its date and all four checks."
                  : licenseStatus === "not_valid"
                    ? "Holds the driver again for every release made on a state letter before the MVR's date. Needs the file and its date."
                    : "Rooler only records the convictions. No hold is released or put back."}
              </p>
              {shownHere ? <MvrShownPanel shown={shownHere} /> : null}
              {licenseStatus === "valid" ? (
                <div className="flex flex-col gap-1.5 rounded-xl border border-line p-3">
                  {MVR_CHECK_KEYS.map((key) => (
                    <FormField
                      key={key}
                      control={form.control}
                      name={`mvr_checks.${key}`}
                      render={({ field, fieldState }) => (
                        <div className="flex flex-col gap-0.5">
                          <label className="flex cursor-pointer items-center gap-2 text-sm/5 text-label">
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={(value) => field.onChange(value === true)}
                              disabled={busy}
                              className="size-5"
                            />
                            {CHECK_LABELS[key]}
                          </label>
                          {fieldState.error ? (
                            <p role="alert" className="pl-7 text-[13px]/5 text-accent-red">
                              {fieldState.error.message}
                            </p>
                          ) : null}
                        </div>
                      )}
                    />
                  ))}
                </div>
              ) : null}
            </div>

            <MvrConvictionRows control={form.control} disabled={busy} />

            {formError ? (
              <p role="alert" className="text-[13px]/5 text-accent-red">
                {formError}
              </p>
            ) : null}
          </div>
        </CreatePageCard>
        <CreatePageFooter
          submitLabel="Save the MVR"
          disabled={busy}
          isSubmitting={pending}
          onCancel={onCancel}
        />
      </form>
    </Form>
  );
}
