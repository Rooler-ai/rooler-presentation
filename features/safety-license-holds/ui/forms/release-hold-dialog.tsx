"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import {
  cdlDisqualificationReleaseFormSchema,
  type CdlDisqualificationReleaseFormValues,
} from "@/shared/schemas";
import { EditTextareaField, FormModal, FormModalFooter } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useReleaseDisqualificationHold } from "../../hooks/use-license-holds";
import { toReleaseHoldBody } from "../../lib/license-hold-payloads";
import { showRefusalUnder } from "./form-refusal";

/**
 * "Release the hold" (`release_hold`) — a person reviewed a likely
 * disqualification and lets the driver be dispatched while it waits for the
 * MVR or the state's notice. A reason of 10+ characters is required; the row
 * stays likely and can still be confirmed or cleared.
 */
export function ReleaseHoldDialog({
  disqualificationUuid,
  title,
  open,
  onOpenChange,
}: {
  disqualificationUuid: string;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = `cdl-disqualification-release-${disqualificationUuid}`;
  const mutation = useReleaseDisqualificationHold(disqualificationUuid);
  const form = useForm<CdlDisqualificationReleaseFormValues>({
    resolver: zodResolver(cdlDisqualificationReleaseFormSchema),
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    if (open) form.reset({ reason: "" });
  }, [open, form]);

  const submit = form.handleSubmit((values) =>
    mutation.mutate(toReleaseHoldBody(values), {
      onSuccess: () => onOpenChange(false),
      onError: (error) => showRefusalUnder(error, form, "reason"),
    }),
  );

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && mutation.isPending) return;
        onOpenChange(next);
      }}
      title={title}
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          isPending={mutation.isPending}
          submitLabel="Release"
          pendingLabel="Releasing…"
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} className="flex flex-col gap-4">
          <p className="px-1 text-sm text-label-secondary">
            The driver can be dispatched again. The disqualification stays likely until the MVR or
            the state&apos;s notice confirms or clears it. Say why you&apos;re releasing it.
          </p>
          <EditTextareaField
            control={form.control}
            name="reason"
            label="Reason"
            placeholder="At least 10 characters — e.g. what you checked and who approved it"
          />
        </form>
      </Form>
    </FormModal>
  );
}
