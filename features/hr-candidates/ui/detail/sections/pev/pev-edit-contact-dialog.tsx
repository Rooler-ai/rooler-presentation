"use client";

import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { PevRequestRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  EditFieldRow,
  EditPhoneField,
  EditTextareaField,
  EditTextField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { usePevRequestCommand } from "../../../../hooks/use-candidate-pev-actions";
import {
  pevEditContactDefaults,
  pevEditContactSchema,
  pevEmailChangeResends,
  toPevRequestUpdate,
  type PevEditContactInput,
  type PevEditContactValues,
} from "../../../../lib/pev-edit-contact.schema";

/**
 * "Edit contact details" of an employer card: the employer's name, the
 * safety contact's name, email, phone and fax, and a note — prefilled from
 * the request each time it opens; only what changed is sent.
 *
 * On a request already sent, a new email sends the request again to that
 * address with a new link, and the old link stops working — the dialog says
 * so under the email (stronger once the email is changed). An employer added
 * without an email gets one here, so its request can go out.
 */
export function PevEditContactDialog({
  candidateUuid,
  request,
  open,
  onOpenChange,
}: {
  candidateUuid: string;
  request: PevRequestRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const update = usePevRequestCommand(candidateUuid, request.uuid);
  const form = useForm<PevEditContactInput, unknown, PevEditContactValues>({
    resolver: zodResolver(pevEditContactSchema),
    defaultValues: pevEditContactDefaults(request),
  });

  // Fresh from the request every time it opens — a second edit must not show the first's draft.
  useEffect(() => {
    if (open) form.reset(pevEditContactDefaults(request));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset on open only, not on a refetch mid-edit
  }, [open]);

  const resends = pevEmailChangeResends(request);
  const emailChanged =
    resends &&
    Boolean(form.formState.dirtyFields.contact_email) &&
    (form.watch("contact_email") ?? "").trim() !== (request.contact_email ?? "");
  const pending = update.isPending;

  const submit = form.handleSubmit(async (values) => {
    const body = toPevRequestUpdate(values, form.formState.dirtyFields);
    if (Object.keys(body).length === 0) {
      onOpenChange(false);
      return;
    }
    try {
      const saved = await update.mutateAsync({ command: "update", body });
      const resent = resends && body.contact_email && body.contact_email !== request.contact_email;
      showSuccessToast(
        resent
          ? `Request sent again to ${body.contact_email}`
          : `${saved.employer_name}'s contact details saved`,
      );
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, "Could not save the contact details");
    }
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Edit contact details"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 min-w-20 rounded-xl border-line shadow-none"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            className="h-9 min-w-20 gap-1.5 rounded-xl px-4 shadow-none"
            disabled={pending}
          >
            {pending ? <Spinner className="size-4" /> : null}
            {pending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-1.5"
        >
          <EditTextField
            control={form.control}
            name="employer_name"
            label="Employer name"
            required
            disabled={pending}
          />
          <EditTextField
            control={form.control}
            name="contact_name"
            label="Safety contact name"
            disabled={pending}
          />
          <div className="flex flex-col gap-1">
            <EditTextField
              control={form.control}
              name="contact_email"
              label="Safety contact email"
              placeholder="safety@company.com"
              disabled={pending}
            />
            {resends ? (
              <p
                className={cn(
                  "px-1 text-xs/4.5 font-medium",
                  emailChanged ? "text-accent-orange" : "text-label-tertiary",
                )}
              >
                {emailChanged
                  ? "Saving sends the request again to this address with a new link. The link already sent stops working."
                  : "The request is already out: a new email sends it again with a new link, and the old link stops working."}
              </p>
            ) : null}
          </div>
          <EditFieldRow>
            <EditPhoneField
              control={form.control}
              name="contact_phone"
              label="Phone"
              disabled={pending}
            />
            <EditPhoneField
              control={form.control}
              name="contact_fax"
              label="Fax"
              disabled={pending}
            />
          </EditFieldRow>
          <EditTextareaField
            control={form.control}
            name="note"
            label="Note (optional)"
            placeholder="Anything about reaching this employer"
            className="h-20"
            disabled={pending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
