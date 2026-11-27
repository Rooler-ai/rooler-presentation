"use client";

import { useFormContext, useWatch } from "react-hook-form";

import type { UploadFiles } from "@/shared/hooks";
import type { DocumentReadFormValues } from "@/shared/schemas";
import { useSingleCompanyId } from "@/shared/tenancy";
import { CompanyField, EditEntityField, UploadDropzone } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";

import { DOCUMENT_READ_MAX_FILES } from "../../model/document-read";
import { SafetyInlineError } from "../safety-inline-error";
import { useElapsedSeconds } from "./use-elapsed-seconds";

/**
 * The fields of a create page's Auto tab before the read (`documentReadFormSchema`):
 * the company under several, the driver the files are stored on (picking a
 * driver presets their company), the dropzone and, while the read runs, a
 * busy line with the seconds so far — it can take a minute. `error` is the
 * read's in-place sentence (`useSafetyDocumentRead`). Rendered inside the
 * step's `Form`; the footer's Next is the form's submit.
 */
export function DocumentReadUploadStep({
  files,
  caption,
  isReading,
  readingLabel,
  error,
  disabled,
}: {
  files: UploadFiles;
  /** The blue line in the dropzone — what this read takes. */
  caption: string;
  isReading: boolean;
  /** "Reading the ticket…" */
  readingLabel: string;
  error: string | null;
  disabled?: boolean;
}) {
  const { control, getValues, setValue } = useFormContext<DocumentReadFormValues>();
  const singleCompanyId = useSingleCompanyId();
  const requireCompany = !singleCompanyId;
  const picked = useWatch({ control, name: "company_uuid" });
  const companyUuid = picked || singleCompanyId;
  const seconds = useElapsedSeconds(isReading);
  const busy = Boolean(disabled) || isReading;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <CompanyField variant="floating" disabled={busy} />
      <EditEntityField
        control={control}
        name="driver_uuid"
        label="Driver"
        entityType="driver"
        params={companyUuid ? { companyUuid } : undefined}
        required
        disabled={busy}
        onSelect={(option) => {
          // Under several companies, the driver's own company is the likely one.
          const company = option?.company?.uuid;
          if (requireCompany && company && !getValues("company_uuid")) {
            setValue("company_uuid", company, { shouldValidate: true });
          }
        }}
      />
      <UploadDropzone files={files} title="Add file" caption={caption} disabled={busy} />
      <p className="text-xs text-label-secondary">
        PDF or photos, up to {DOCUMENT_READ_MAX_FILES} files, 20 MB each. The files are stored on
        the driver.
      </p>
      {isReading ? (
        <div role="status" className="flex flex-wrap items-center gap-x-2 gap-y-0.5 py-1">
          <Spinner className="size-4" />
          <p className="text-sm/5 text-label">
            {readingLabel} <span className="text-label-tertiary tabular-nums">{seconds}s</span>
          </p>
          <p className="text-[13px]/5 text-label-secondary">
            This can take a minute. Keep this page open.
          </p>
        </div>
      ) : null}
      <SafetyInlineError>{error}</SafetyInlineError>
    </div>
  );
}
