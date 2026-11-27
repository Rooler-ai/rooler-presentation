"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";

import { useUpdateDocumentDatesMutation, type DocumentSlotsOwner } from "@/entities/document-slots";
import type { SlotDates, SlotFileRead } from "@/shared/api/generated/models";
import { documentSlotDatesFormSchema, type DocumentSlotDatesFormValues } from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

const FORM_ID = "document-dates-form";

const fromFile = (file: SlotFileRead | null): DocumentSlotDatesFormValues => ({
  issued_on: file?.issued_on ?? "",
  expires_on: file?.expires_on ?? "",
  // Updating may clear the expiry; the server marks the slot as needing it.
  requires_expiry: false,
});

/** Only the dates that changed; an emptied one is sent as null, which clears it. */
const changedDates = (
  before: DocumentSlotDatesFormValues,
  after: DocumentSlotDatesFormValues,
): SlotDates => {
  const dates: SlotDates = {};
  if (after.issued_on !== before.issued_on) dates.issued_on = after.issued_on || null;
  if (after.expires_on !== before.expires_on) dates.expires_on = after.expires_on || null;
  return dates;
};

export interface DocumentDatesDialogProps {
  owner: DocumentSlotsOwner;
  slotCode: string | null;
  slotLabel: string;
  /** The file whose dates change — kept while the modal fades out. */
  file: SlotFileRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * "Update dates" from a slot file's ⋮ menu (`PATCH /{trucks|trailers}/{uuid}/
 * document-slots/{slot_code}/files/{file_uuid}`, `truck:update` / `trailer:update`): the file's
 * issue and expiry dates, filled with what's on record (read from the file or
 * typed). Only changed fields go out; an emptied field clears that date. The
 * dates become hand-typed, so a later reading never overwrites them.
 */
export function DocumentDatesDialog({
  owner,
  slotCode,
  slotLabel,
  file,
  open,
  onOpenChange,
}: DocumentDatesDialogProps) {
  const update = useUpdateDocumentDatesMutation(owner);
  const form = useForm<DocumentSlotDatesFormValues>({
    resolver: zodResolver(
      documentSlotDatesFormSchema,
    ) as unknown as Resolver<DocumentSlotDatesFormValues>,
    defaultValues: fromFile(file),
  });

  // Fresh values each time it opens, from the file as it is now.
  useEffect(() => {
    if (open) form.reset(fromFile(file));
  }, [open, file, form]);

  const onSubmit = async (values: DocumentSlotDatesFormValues) => {
    if (!file || !slotCode) return;
    const dates = changedDates(fromFile(file), values);
    if (Object.keys(dates).length === 0) {
      onOpenChange(false);
      return;
    }
    try {
      await update.mutateAsync({ slotCode, fileUuid: file.uuid, dates });
      showSuccessToast(`${slotLabel}: dates updated.`);
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, `Couldn't update the dates of ${file.name}.`);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && update.isPending) return;
        onOpenChange(next);
      }}
      title="Update dates"
      footer={
        <FormModalFooter
          formId={FORM_ID}
          submitLabel="Save"
          pendingLabel="Saving…"
          isPending={update.isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-3"
          noValidate
        >
          {file ? (
            <p className="truncate text-sm/5 text-label-secondary" title={file.name}>
              {slotLabel} · {file.name}
            </p>
          ) : null}
          <EditFieldRow>
            <EditDateField
              control={form.control}
              name="issued_on"
              label="Issue date"
              disabled={update.isPending}
            />
            <EditDateField
              control={form.control}
              name="expires_on"
              label="Expiry date"
              disabled={update.isPending}
            />
          </EditFieldRow>
          <p className="text-sm/5 text-label-tertiary">
            Dates you enter here are kept as typed — reading the file again won&apos;t change them.
          </p>
        </form>
      </Form>
    </FormModal>
  );
}
