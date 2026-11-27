"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { SOP_ATTACHMENT_KINDS, SOP_ATTACHMENT_KIND_LABELS, type SopDetail } from "@/entities/sop";
import { useUploadFiles } from "@/shared/hooks";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { useTargetCompanyUuid } from "@/shared/tenancy";
import {
  CompanyField,
  EditSelectField,
  EditTextField,
  FormModal,
  FormModalFooter,
  UploadDropzone,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useAddSopAttachmentMutation } from "../../hooks";
import {
  addSopAttachmentFormDefaults,
  addSopAttachmentFormSchema,
  sopAttachmentTakesFile,
  type AddSopAttachmentFormValues,
} from "../../lib";

const FORM_ID = "sop-add-attachment-form";

const KIND_OPTIONS = SOP_ATTACHMENT_KINDS.map((value) => ({
  value,
  label: SOP_ATTACHMENT_KIND_LABELS[value],
}));

/** Slides, a PDF or a video — one list for all three, so a pick survives a change of kind. */
const FILE_ACCEPT = ".ppt,.pptx,.key,.odp,application/pdf,video/*";

/**
 * "Add attachment" (`POST …/attachments`): slides, a PDF or a video is
 * uploaded first — into a company's "SOP attachments" folder (the company
 * field shows when several companies are selected) — a link is an https://
 * address. It goes out with the next published version. The backend's
 * refusals (the 30 cap, a link that isn't https) show in the dialog as sent.
 * Mount it only while open.
 */
export function AddSopAttachmentDialog({
  sop,
  open,
  onOpenChange,
}: {
  sop: SopDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const add = useAddSopAttachmentMutation();
  const pending = add.isPending;
  const [formError, setFormError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const form = useForm<AddSopAttachmentFormValues>({
    resolver: zodResolver(addSopAttachmentFormSchema),
    defaultValues: addSopAttachmentFormDefaults(),
  });
  const kind = useWatch({ control: form.control, name: "kind" });
  const pickedCompany = useWatch({ control: form.control, name: "company_uuid" });
  const companyUuid = useTargetCompanyUuid(pickedCompany || null);
  const takesFile = sopAttachmentTakesFile(kind);
  const files = useUploadFiles({
    multiple: false,
    maxFiles: 1,
    accept: FILE_ACCEPT,
  });

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    setFileError(null);
    let file: File | undefined;
    if (sopAttachmentTakesFile(values.kind)) {
      file = files.getValidFiles()[0];
      if (!file) {
        setFileError("Upload the file.");
        return;
      }
      if (!companyUuid) {
        form.setError("company_uuid", {
          type: "manual",
          message: "Choose the company whose files keep it.",
        });
        return;
      }
    }
    add.mutate(
      {
        sopUuid: sop.uuid,
        kind: values.kind,
        title: values.title.trim(),
        ...(file && companyUuid
          ? { file, fileOwner: { owner_type: "companies" as const, owner_uuid: companyUuid } }
          : { url: values.url.trim() }),
      },
      {
        onSuccess: () => {
          showSuccessToast("Attachment added. It goes out with the next published version.");
          onOpenChange(false);
        },
        onError: (error) => {
          // The cap, a link that isn't https, a retired SOP, a file not found: in the dialog, as sent.
          const status = httpStatusOf(error);
          if (status === 404 || status === 409 || status === 422) {
            setFormError(getApiErrorMessage(error, "Couldn't add the attachment."));
            return;
          }
          showApiErrorToast(error, "Couldn't add the attachment.");
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Add attachment"
      // Every file-upload modal is 660px (Figma 5538:80359).
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Add"
          pendingLabel={takesFile ? "Uploading…" : "Adding…"}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-3"
        >
          <p className="px-1 text-sm text-label-secondary">
            It goes out with the next published version of {sop.title}; the version in effect keeps
            the set it was published with.
          </p>
          <EditSelectField
            control={form.control}
            name="kind"
            label="Kind"
            options={KIND_OPTIONS}
            required
            disabled={pending}
          />
          <EditTextField
            control={form.control}
            name="title"
            label="Title"
            required
            disabled={pending}
          />
          {takesFile ? (
            <>
              <CompanyField disabled={pending} />
              <div className="flex flex-col gap-1.5">
                <UploadDropzone
                  files={files}
                  title="Upload the file"
                  caption={
                    kind === "video" ? "A video file" : kind === "pdf" ? "A PDF" : "Slides or a PDF"
                  }
                  disabled={pending}
                />
                {fileError ? (
                  <p role="alert" className="px-1 text-xs text-accent-red">
                    {fileError}
                  </p>
                ) : null}
              </div>
            </>
          ) : (
            <EditTextField
              control={form.control}
              name="url"
              label="Link (https://…)"
              required
              disabled={pending}
            />
          )}
          {formError ? (
            <p role="alert" className="px-1 text-sm text-accent-red">
              {formError}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
