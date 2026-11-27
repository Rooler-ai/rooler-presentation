"use client";

import { useId } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { MAIL_SECURITY_LIST_LABELS, MAIL_SECURITY_MATCH_LABELS } from "@/entities/mail-security";
import type { MailSecurityListEntryCreate } from "@/shared/api/generated/models";
import {
  EditDateField,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import {
  LIST_ENTRY_DEFAULTS,
  listEntryFormSchema,
  listEntryFormToCreate,
  todayIsoDate,
  type ListEntryFormValues,
} from "../../lib/list-entry-form";

const LIST_OPTIONS = [
  { value: "approve", label: `${MAIL_SECURITY_LIST_LABELS.approve} — trust this sender` },
  { value: "block", label: `${MAIL_SECURITY_LIST_LABELS.block} — always block` },
] as const;

const MATCH_OPTIONS = [
  { value: "address", label: `${MAIL_SECURITY_MATCH_LABELS.address} — one email address` },
  { value: "domain", label: `${MAIL_SECURITY_MATCH_LABELS.domain} — everyone at a domain` },
] as const;

/**
 * The create mutation of a list (`useCreateMailboxListEntryMutation(uuid)` or
 * `useCreateOrgListEntryMutation()`); the hook toasts its own errors.
 */
export interface ListEntryCreateMutation {
  mutate: (body: MailSecurityListEntryCreate, options: { onSuccess: () => void }) => void;
  isPending: boolean;
}

/**
 * Add an entry to an approve / block list (a mailbox's personal lists or the
 * organization's): approve or block one address or a whole domain, with an
 * optional note and expiry (the end of the picked local day). Mount it only
 * while open (each opening starts blank). A failure (409 duplicate included)
 * is toasted by the hook and keeps the dialog open.
 */
export function ListEntryDialog({
  create,
  open,
  onOpenChange,
  title = "Add entry",
  description,
}: {
  create: ListEntryCreateMutation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  /** A hint under the fields. */
  description?: string;
}) {
  const formId = useId();
  const pending = create.isPending;

  const form = useForm<ListEntryFormValues>({
    resolver: zodResolver(listEntryFormSchema),
    defaultValues: LIST_ENTRY_DEFAULTS,
  });
  const match = useWatch({ control: form.control, name: "match" });

  const onSubmit = form.handleSubmit((values) => {
    create.mutate(listEntryFormToCreate(values), {
      onSuccess: () => {
        showSuccessToast(values.list === "approve" ? "Sender approved." : "Sender blocked.");
        onOpenChange(false);
      },
    });
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={title}
      size="sm"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Add entry"
          pendingLabel="Adding…"
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-2"
        >
          <EditSelectField
            control={form.control}
            name="list"
            label="List"
            options={LIST_OPTIONS}
            required
            disabled={pending}
          />
          <EditSelectField
            control={form.control}
            name="match"
            label="Match"
            options={MATCH_OPTIONS}
            required
            disabled={pending}
          />
          <EditTextField
            control={form.control}
            name="value"
            label={match === "domain" ? "Domain" : "Email address"}
            placeholder={match === "domain" ? "example.com" : "name@example.com"}
            required
            disabled={pending}
          />
          <EditDateField
            control={form.control}
            name="expires_on"
            label="Expires on (optional)"
            min={todayIsoDate()}
            disabled={pending}
          />
          <EditTextareaField
            control={form.control}
            name="note"
            label="Note (optional)"
            placeholder="Why this sender is on the list"
            disabled={pending}
          />
          {description ? <p className="px-1 text-xs text-label-tertiary">{description}</p> : null}
        </form>
      </Form>
    </FormModal>
  );
}
