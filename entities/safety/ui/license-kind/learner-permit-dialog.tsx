"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useRef } from "react";
import { useForm, type Resolver } from "react-hook-form";

import { toIsoDate } from "@/shared/lib/format";
import {
  LEARNER_PERMIT_CODES_MAX,
  LEARNER_PERMIT_FORM_DEFAULTS,
  learnerPermitFormSchema,
  type LearnerPermitFormValues,
} from "@/shared/schemas";
import {
  ChipsInput,
  EditDateField,
  EditSelectField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconFile06, IconTrash01, IconUpload01 } from "@/shared/ui/icons";

import { useAddLearnerPermit } from "../../hooks/use-driver-license-kind";
import { TICKET_FILE_ACCEPT, useTicketFileUpload } from "../../hooks/use-ticket-file-upload";
import { learnerPermitFormToBody } from "../../model/license-kind";

const LICENSE_CLASSES = [
  { value: "A", label: "Class A" },
  { value: "B", label: "Class B" },
  { value: "C", label: "Class C" },
];

const isCode = (text: string) => /^[A-Za-z0-9]{1,3}$/.test(text.trim());
const lettersOnly = (raw: string) =>
  raw
    .replace(/[^A-Za-z]/g, "")
    .slice(0, 2)
    .toUpperCase();

/**
 * Add a commercial learner's permit (`POST /safety/drivers/{uuid}/learner-permits`,
 * handoff safety 14 §0): number, state, class, endorsements, restrictions,
 * issued and expiry dates (the expiry is required) and the scan, uploaded with
 * `useTicketFileUpload` (`purpose: learner_permit`; needs `citation:manage`
 * or `cdl_disqualification:record`, so the attach row says when it's off).
 * Mounted while open: each opening starts from an empty form.
 */
export function LearnerPermitDialog({
  driverUuid,
  onClose,
}: {
  driverUuid: string;
  onClose: () => void;
}) {
  const formId = useId();
  const add = useAddLearnerPermit(driverUuid);
  const upload = useTicketFileUpload(driverUuid);
  const fileInput = useRef<HTMLInputElement>(null);
  const today = toIsoDate(new Date());

  const form = useForm<LearnerPermitFormValues>({
    resolver: zodResolver(learnerPermitFormSchema) as unknown as Resolver<LearnerPermitFormValues>,
    defaultValues: LEARNER_PERMIT_FORM_DEFAULTS,
  });
  const fileUuid = form.watch("fileUuid");
  const busy = add.isPending || upload.isUploading;

  const submit = form.handleSubmit((values) =>
    add.mutate(learnerPermitFormToBody(values), {
      onSuccess: () => {
        showSuccessToast("Learner's permit saved.");
        onClose();
      },
      onError: (error) => showApiErrorToast(error, "Couldn't save the learner's permit."),
    }),
  );

  const codesField = (name: "endorsements" | "restrictions", label: string, hint: string) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex flex-col gap-1.5">
          <FormLabel className="text-[13px] text-label-secondary">{label}</FormLabel>
          <FormControl>
            <ChipsInput
              tags={field.value.map((text) => ({ id: text, text }))}
              onChange={(tags) => field.onChange(tags.map((tag) => tag.text.trim().toUpperCase()))}
              placeholder={hint}
              validateTag={isCode}
              addOnBlur
              maxTags={LEARNER_PERMIT_CODES_MAX}
              disabled={busy}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <FormModal
      open
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
      title="Add a learner's permit"
      size="sm"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={onClose}
          isPending={add.isPending}
          submitDisabled={upload.isUploading}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-2">
          <EditDateField
            control={form.control}
            name="expiresOn"
            label="Expires on"
            min={today}
            required
            disabled={busy}
          />
          <EditDateField
            control={form.control}
            name="issuedOn"
            label="Issued on"
            max={today}
            disabled={busy}
          />
          <EditTextField
            control={form.control}
            name="permitNumber"
            label="Permit number"
            disabled={busy}
          />
          <div className="flex gap-2">
            <EditTextField
              control={form.control}
              name="state"
              label="State"
              placeholder="TX"
              sanitize={lettersOnly}
              disabled={busy}
            />
            <EditSelectField
              control={form.control}
              name="licenseClass"
              label="Class"
              options={LICENSE_CLASSES}
              disabled={busy}
            />
          </div>
          {codesField("endorsements", "Endorsements", "N, then Enter")}
          {codesField("restrictions", "Restrictions", "L, then Enter")}

          <div className="flex min-h-12 items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2">
            <IconFile06 className="size-5 shrink-0 text-label-secondary" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium text-label">Permit scan</span>
              <span className="text-xs text-label-secondary">
                {fileUuid
                  ? "Attached — filed in the driver's documents"
                  : upload.canAttach
                    ? "PDF or image, up to 25 MB"
                    : "You don't have permission to attach files here."}
              </span>
            </div>
            <input
              ref={fileInput}
              type="file"
              accept={TICKET_FILE_ACCEPT}
              className="hidden"
              aria-label="Permit scan"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) {
                  upload.uploadFile(file, "learner_permit", (uuid) =>
                    form.setValue("fileUuid", uuid, { shouldDirty: true }),
                  );
                }
              }}
            />
            {fileUuid ? (
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label="Remove the permit scan"
                  disabled={busy}
                  onClick={() => form.setValue("fileUuid", null, { shouldDirty: true })}
                >
                  <IconTrash01 className="size-4" aria-hidden />
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 shrink-0 gap-1.5 px-2.5"
                disabled={!upload.canAttach || busy}
                onClick={() => fileInput.current?.click()}
              >
                {upload.isUploading ? (
                  <Spinner className="size-4" />
                ) : (
                  <IconUpload01 className="size-4" aria-hidden />
                )}
                {upload.isUploading ? "Uploading…" : "Attach"}
              </Button>
            )}
          </div>
        </form>
      </Form>
    </FormModal>
  );
}
