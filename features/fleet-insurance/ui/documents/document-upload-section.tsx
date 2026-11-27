"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadFiles } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  insuranceDocumentUploadFormSchema,
  type InsuranceDocumentUploadFormValues,
} from "@/shared/schemas";
import {
  EditFieldRow,
  EditSelectField,
  showApiErrorToast,
  showSuccessToast,
  showWarningToast,
  UploadDropzone,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { DetailPageSection } from "@/shared/ui/detail";
import { IconUploadCloud01 } from "@/shared/ui/icons";

import { useCanReadCoverages, useCoveragesQuery } from "../../hooks/use-coverages";
import { useUploadInsuranceDocumentMutation } from "../../hooks/use-documents";
import { COVERAGES_NO_ACCESS_HINT } from "../../lib/coverages";
import {
  DOCUMENT_KIND_OPTIONS,
  insuranceDocumentHref,
  readKeptDocumentMessage,
  readKeptDocumentUuid,
} from "../../lib/documents";
import { NO_COVERAGE, uploadFormDefaults, uploadFormToBody } from "../../lib/documents-form";
import {
  INSURANCE_DOCUMENT_MAX_BYTES,
  INSURANCE_DOCUMENT_PICKER_ACCEPT,
  coverageKindLabel,
} from "../../model/types";

const FORM_ID = "insurance-document-upload-form";

/**
 * "Upload a document": the declarations page, the vehicle schedule or an
 * endorsement, optionally for one coverage. An export is read on the spot and
 * opens its review; a scan is read in the background and shows "Reading…" in
 * the list below; an unreadable export (422, file kept) opens for manual entry.
 */
export function DocumentUploadSection() {
  const router = useScopedRouter();
  const canManage = useCan(PERMISSIONS.FLEET_INSURANCE_MANAGE);
  const upload = useUploadInsuranceDocumentMutation();
  const coverages = useCoveragesQuery();
  const canReadCoverages = useCanReadCoverages();

  const form = useForm<InsuranceDocumentUploadFormValues>({
    resolver: zodResolver(
      insuranceDocumentUploadFormSchema,
    ) as unknown as Resolver<InsuranceDocumentUploadFormValues>,
    defaultValues: uploadFormDefaults(),
  });
  const { setValue, formState, reset } = form;

  const files = useUploadFiles({
    multiple: false,
    accept: INSURANCE_DOCUMENT_PICKER_ACCEPT,
    maxSize: INSURANCE_DOCUMENT_MAX_BYTES,
    onFilesChange: (picked) => {
      const file = picked[0]?.file;
      setValue("file", file instanceof File ? file : null, {
        shouldValidate: formState.isSubmitted,
      });
    },
  });
  const { clearFiles } = files.actions;

  const coverageOptions = [
    { value: NO_COVERAGE, label: "Match each line to its coverage" },
    ...(coverages.data ?? [])
      .filter((coverage) => coverage.active)
      .map((coverage) => ({
        value: coverage.uuid,
        label: [coverageKindLabel(coverage.kind), coverage.insurer_name, coverage.policy_number]
          .filter(Boolean)
          .join(" · "),
      })),
  ];

  const onSubmit = (values: InsuranceDocumentUploadFormValues) => {
    upload.mutate(uploadFormToBody(values), {
      onSuccess: (doc) => {
        reset(uploadFormDefaults());
        clearFiles();
        if (doc.status === "reading") {
          showSuccessToast(
            "Uploaded. Reading the scan — a few minutes for a long one. It shows below when done.",
          );
          return;
        }
        if (doc.status === "unreadable") {
          showWarningToast(doc.error ?? "The file couldn't be read. Add the vehicles by hand.");
        } else {
          showSuccessToast(
            `Read ${doc.vins_read} VIN${doc.vins_read === 1 ? "" : "s"}, ${doc.vins_auto_matched} matched the fleet.`,
          );
        }
        router.push(insuranceDocumentHref(doc.uuid));
      },
      onError: (error) => {
        const kept = readKeptDocumentUuid(error);
        if (kept) {
          reset(uploadFormDefaults());
          clearFiles();
          showWarningToast(
            readKeptDocumentMessage(error) ??
              "Nothing could be read. The file is kept: add the vehicles by hand.",
          );
          router.push(insuranceDocumentHref(kept));
          return;
        }
        showApiErrorToast(error, "Couldn't upload the document.");
      },
    });
  };

  const fileError = formState.errors.file?.message;
  const disabled = !canManage || upload.isPending;

  return (
    <DetailPageSection title="Upload a document">
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-3"
          noValidate
        >
          <EditFieldRow>
            <EditSelectField
              control={form.control}
              name="kind"
              label="What it is"
              options={DOCUMENT_KIND_OPTIONS}
              required
              disabled={disabled}
            />
            <EditSelectField
              control={form.control}
              name="coverage_uuid"
              label="Which coverage is it for?"
              options={coverageOptions}
              disabled={disabled}
            />
          </EditFieldRow>
          <p className="text-sm/5 font-medium text-label-tertiary">
            Pick the coverage when the whole file is for one policy. Otherwise leave it on
            &ldquo;Match each line&rdquo;: Rooler attaches each vehicle by the coverage its line
            names (&ldquo;AL / PD&rdquo;, &ldquo;Physical Damage&rdquo;), and you choose one for the
            rest when you confirm.
          </p>
          {canReadCoverages ? null : (
            <p className="text-sm/5 font-medium text-label-tertiary">{COVERAGES_NO_ACCESS_HINT}</p>
          )}

          <div className="flex flex-col gap-1">
            <UploadDropzone
              files={files}
              title="Drag and drop the file here, or click to browse"
              caption="Excel or CSV from your agency works best; a scanned PDF or photo also works · up to 20 MB"
              captionClassName="leading-5 text-label-tertiary"
              icon={
                <IconUploadCloud01
                  className="mb-2 size-8 text-label-secondary"
                  aria-hidden="true"
                />
              }
              disabled={disabled}
            />
            {fileError ? (
              <p role="alert" className="text-sm/5 font-medium text-accent-red">
                {fileError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm/5 font-medium text-label-tertiary">
              {canManage
                ? "Each VIN is checked (check digit, NHTSA vPIC) and matched against your trucks and trailers."
                : "You can view documents, but uploading needs the insurance manage permission."}
            </p>
            <Button
              type="submit"
              form={FORM_ID}
              className="h-9 shrink-0 rounded-[10px]"
              disabled={disabled}
            >
              {upload.isPending ? <Spinner className="size-4" /> : null}
              {upload.isPending ? "Uploading…" : "Upload"}
            </Button>
          </div>
        </form>
      </Form>
    </DetailPageSection>
  );
}
