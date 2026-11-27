"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";
import {
  LICENSE_ACTION_KINDS,
  licenseActionFormSchema,
  type LicenseActionFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditSelectField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useRecordLicenseAction } from "../../hooks/use-license-holds";
import { LICENSE_ACTION_LABEL } from "../../lib/license-hold-format";
import { toLicenseActionBody } from "../../lib/license-hold-payloads";
import { TicketFileField } from "./ticket-file-field";
import { showRefusalUnder } from "./form-refusal";

const ACTION_OPTIONS = LICENSE_ACTION_KINDS.map((value) => ({
  value,
  label: LICENSE_ACTION_LABEL[value] ?? value,
}));

const STATE_OPTIONS = [...US_STATE_OPTIONS];

const emptyValues = (): LicenseActionFormValues => ({
  driver_uuid: "",
  action: "suspended",
  state: "",
  told_on: "",
  from_on: "",
  to_on: "",
  note: "",
  evidence_file_uuid: "",
});

/**
 * "Record a license action" — Safety enters a suspension, revocation,
 * cancellation or disqualification from the state's letter or the MVR
 * (383.33). Starts from the driver picker. Dispatch is held at once, whatever
 * the company's enforce switch says, until proof of reinstatement. Opens the
 * new notice on success.
 */
export function LicenseActionDialog({
  open,
  onOpenChange,
  onRecorded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecorded: (noticeUuid: string) => void;
}) {
  const formId = "license-hold-license-action";
  const mutation = useRecordLicenseAction();
  // An upload in flight blocks Save and closing, so its file is never lost.
  const [uploading, setUploading] = useState(false);
  const form = useForm<LicenseActionFormValues>({
    resolver: zodResolver(licenseActionFormSchema),
    defaultValues: emptyValues(),
  });
  const driverUuid = form.watch("driver_uuid");

  useEffect(() => {
    if (open) form.reset(emptyValues());
  }, [open, form]);

  const submit = form.handleSubmit((values) =>
    mutation.mutate(
      { driverUuid: values.driver_uuid, body: toLicenseActionBody(values) },
      {
        onSuccess: (created) => {
          onOpenChange(false);
          onRecorded(created.uuid);
        },
        onError: (error) => showRefusalUnder(error, form, "told_on"),
      },
    ),
  );

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && (mutation.isPending || uploading)) return;
        onOpenChange(next);
      }}
      title="Record a license action"
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => {
            if (!uploading) onOpenChange(false);
          }}
          isPending={mutation.isPending}
          submitDisabled={uploading}
          submitLabel="Record"
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} className="flex flex-col gap-4">
          <p className="px-1 text-sm text-label-secondary">
            Dispatch is held from the start date until proof the license is valid again — the end
            date alone doesn&apos;t release the driver.
          </p>
          <EditEntityField
            control={form.control}
            name="driver_uuid"
            label="Driver"
            entityType="driver"
            required
            onSelect={() => form.setValue("evidence_file_uuid", "")}
          />
          <EditFieldRow>
            <EditSelectField
              control={form.control}
              name="action"
              label="What the state did"
              options={ACTION_OPTIONS}
              required
            />
            <EditSelectField
              control={form.control}
              name="state"
              label="State"
              options={STATE_OPTIONS}
            />
          </EditFieldRow>
          <EditDateField
            control={form.control}
            name="told_on"
            label="Driver got the state's notice (default today)"
          />
          <EditFieldRow>
            <EditDateField
              control={form.control}
              name="from_on"
              label="Starts (default: told on)"
            />
            <EditDateField control={form.control} name="to_on" label="Ends, if the letter says" />
          </EditFieldRow>
          <TicketFileField
            onUploadingChange={setUploading}
            control={form.control}
            name="evidence_file_uuid"
            purpose="state_letter"
            label="The state's letter"
            driverUuid={driverUuid}
          />
          <EditTextareaField control={form.control} name="note" label="Note" />
        </form>
      </Form>
    </FormModal>
  );
}
