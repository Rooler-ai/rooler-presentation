"use client";

import { useEffect } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  slotFiles,
  useAssignDocumentMutation,
  type DocumentSlotsOwner,
} from "@/entities/document-slots";
import type { SlotFileRead, SlotRead } from "@/shared/api/generated/models";
import { documentAssignFormSchema, type DocumentAssignFormValues } from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

const FORM_ID = "document-move-to-slot-form";

const EMPTY: DocumentAssignFormValues = { slot_code: "", issued_on: "", expires_on: "" };

export interface MoveToSlotDialogProps {
  owner: DocumentSlotsOwner;
  /** The file to move — kept while the modal fades out. */
  file: SlotFileRead | null;
  /** The slots a file can go into (`can_upload`). */
  slots: readonly SlotRead[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * "Move to slot…" on an Other files row (`POST /{trucks|trailers}/{uuid}/
 * document-slots/{slot_code}/assign`, `truck:update` / `trailer:update`):
 * pick the slot; the dates are optional. Left empty (and none on record), the
 * server reads them from the file like an upload; typed, they're kept as
 * typed. The file moves into the slot's folder and, by its dates, becomes the
 * slot's current file or goes to its history.
 */
export function MoveToSlotDialog({
  owner,
  file,
  slots,
  open,
  onOpenChange,
}: MoveToSlotDialogProps) {
  const assign = useAssignDocumentMutation(owner);
  const form = useForm<DocumentAssignFormValues>({
    resolver: zodResolver(
      documentAssignFormSchema,
    ) as unknown as Resolver<DocumentAssignFormValues>,
    defaultValues: EMPTY,
  });

  // A fresh form per file, starting from the file's own dates when it has them.
  useEffect(() => {
    if (!open) return;
    form.reset({
      ...EMPTY,
      issued_on: file?.issued_on ?? "",
      expires_on: file?.expires_on ?? "",
    });
  }, [open, file, form]);

  const slotCode = useWatch({ control: form.control, name: "slot_code" });
  const picked = slots.find((slot) => slot.code === slotCode) ?? null;

  const onSubmit = async (values: DocumentAssignFormValues) => {
    if (!file || !picked) return;
    const typed = Boolean(values.issued_on || values.expires_on);
    try {
      await assign.mutateAsync({
        slotCode: values.slot_code,
        body: {
          file_uuid: file.uuid,
          ...(values.issued_on ? { issued_on: values.issued_on } : {}),
          ...(values.expires_on ? { expires_on: values.expires_on } : {}),
        },
      });
      showSuccessToast(
        typed || file.issued_on || file.expires_on
          ? `${file.name} moved to ${picked.label}.`
          : `${file.name} moved to ${picked.label} — reading the dates from the file.`,
      );
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, `Couldn't move ${file.name}.`);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && assign.isPending) return;
        onOpenChange(next);
      }}
      title="Move to slot"
      footer={
        <FormModalFooter
          formId={FORM_ID}
          submitLabel="Move"
          pendingLabel="Moving…"
          isPending={assign.isPending}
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
              {file.name}
            </p>
          ) : null}
          <EditSelectField
            control={form.control}
            name="slot_code"
            label="Slot"
            required
            options={slots.map((slot) => ({ value: slot.code, label: slot.label }))}
            disabled={assign.isPending}
          />
          <EditFieldRow>
            <EditDateField
              control={form.control}
              name="issued_on"
              label="Issue date"
              disabled={assign.isPending}
            />
            <EditDateField
              control={form.control}
              name="expires_on"
              label="Expiry date"
              disabled={assign.isPending}
            />
          </EditFieldRow>
          <p className="text-sm/5 text-label-tertiary">
            Leave the dates empty to have them read from the file.
          </p>
          {picked && slotFiles(picked)[0] ? (
            <p className="text-sm/5 text-label-tertiary">
              {picked.label} already has {slotFiles(picked)[0]?.name}. The one with the latest dates
              becomes the current version; the other goes to its earlier versions.
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
