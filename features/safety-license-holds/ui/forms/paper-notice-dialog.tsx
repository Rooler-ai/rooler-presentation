"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import {
  convictionNoticePaperFormSchema,
  type ConvictionNoticePaperFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  EditTextField,
  FormModal,
  FormModalFooter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useRecordPaperNotice } from "../../hooks/use-license-holds";
import { toPaperNoticeBody } from "../../lib/license-hold-payloads";
import { TicketFileField } from "./ticket-file-field";
import { showRefusalUnder } from "./form-refusal";

const HOME_STATE_OPTIONS = [
  { value: "yes", label: "Yes, the driver told the home state" },
  { value: "no", label: "No" },
];

const emptyValues = (): ConvictionNoticePaperFormValues => ({
  signed_file_uuid: "",
  signed_on: "",
  signed_name: "",
  home_state_told: "",
  home_state_told_on: "",
});

/**
 * "Record a paper notice" — the driver signed the 383.31 notice on paper
 * instead of in the app: the scan (required) is filed instead of the app's
 * signature. The home-state question shows for an out-of-state ticket only.
 */
export function PaperNoticeDialog({
  noticeUuid,
  driverUuid,
  outOfState,
  title,
  open,
  onOpenChange,
}: {
  noticeUuid: string;
  driverUuid: string;
  outOfState: boolean;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = `license-hold-paper-${noticeUuid}`;
  const mutation = useRecordPaperNotice(noticeUuid);
  // An upload in flight blocks Save and closing, so its file is never lost.
  const [uploading, setUploading] = useState(false);
  const form = useForm<ConvictionNoticePaperFormValues>({
    resolver: zodResolver(convictionNoticePaperFormSchema),
    defaultValues: emptyValues(),
  });
  const homeStateTold = form.watch("home_state_told");

  useEffect(() => {
    if (open) form.reset(emptyValues());
  }, [open, form]);

  const submit = form.handleSubmit((values) =>
    mutation.mutate(toPaperNoticeBody(values), {
      onSuccess: () => onOpenChange(false),
      onError: (error) => showRefusalUnder(error, form, "signed_on"),
    }),
  );

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && (mutation.isPending || uploading)) return;
        onOpenChange(next);
      }}
      title={title}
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
          submitLabel="Save"
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} className="flex flex-col gap-4">
          <TicketFileField
            onUploadingChange={setUploading}
            control={form.control}
            name="signed_file_uuid"
            purpose="signed_notice"
            label="The signed notice"
            driverUuid={driverUuid}
            required
          />
          <EditFieldRow>
            <EditDateField
              control={form.control}
              name="signed_on"
              label="Signed on (default today)"
            />
            <EditTextField control={form.control} name="signed_name" label="Name as signed" />
          </EditFieldRow>
          {outOfState ? (
            <EditFieldRow>
              <EditSelectField
                control={form.control}
                name="home_state_told"
                label="Told the home state's licensing office?"
                options={HOME_STATE_OPTIONS}
              />
              {homeStateTold === "yes" ? (
                <EditDateField control={form.control} name="home_state_told_on" label="Told on" />
              ) : null}
            </EditFieldRow>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
