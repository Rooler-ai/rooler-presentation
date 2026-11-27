"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { DisputeDetail } from "@/shared/api/generated/models";
import { EditTextareaField, EditTextField, FormModal, FormModalFooter } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { showSuccessToast } from "@/shared/ui/toast-helpers";

import { usePatchDisputeMutation } from "../../hooks/use-dispute-mutations";
import {
  editDisputeSchema,
  withdrawSchema,
  type EditDisputeValues,
} from "../../model/new-dispute-schema";
import { DisputeOwnerField, DisputeTargetDateField } from "../dispute-fields";

/** Owner, target date and title (`PATCH /disputes/{uuid}`). */
export function EditDisputeDialog({
  dispute,
  open,
  onOpenChange,
}: {
  dispute: DisputeDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const patch = usePatchDisputeMutation(dispute.uuid);
  const initial: EditDisputeValues = {
    title: dispute.title,
    ownerUuid: dispute.owner?.uuid ?? null,
    targetDate: dispute.target_date ?? "",
  };
  const form = useForm<EditDisputeValues>({
    resolver: zodResolver(editDisputeSchema),
    defaultValues: initial,
  });

  useEffect(() => {
    if (open) form.reset(initial);
    // Reset only when the dialog opens; `initial` is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onSubmit = form.handleSubmit((values) => {
    const body: Parameters<typeof patch.mutate>[0] = {};
    if (values.title.trim() !== dispute.title) body.title = values.title.trim();
    if (values.ownerUuid && values.ownerUuid !== (dispute.owner?.uuid ?? null)) {
      body.owner_user_uuid = values.ownerUuid;
    }
    if (values.targetDate && values.targetDate !== (dispute.target_date ?? "")) {
      body.target_date = values.targetDate;
    }
    if (Object.keys(body).length === 0) {
      onOpenChange(false);
      return;
    }
    patch.mutate(body, {
      onSuccess: () => {
        showSuccessToast("Saved");
        onOpenChange(false);
      },
    });
  });

  const pending = patch.isPending;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Edit dispute"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId="edit-dispute-form"
          onCancel={() => onOpenChange(false)}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id="edit-dispute-form" onSubmit={onSubmit} className="flex flex-col gap-2" noValidate>
          <EditTextField
            control={form.control}
            name="title"
            label="Title"
            required
            disabled={pending}
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <DisputeOwnerField control={form.control} name="ownerUuid" disabled={pending} />
            <DisputeTargetDateField control={form.control} name="targetDate" disabled={pending} />
          </div>
        </form>
      </Form>
    </FormModal>
  );
}

/** Withdraw with a reason of 10+ characters; frees the record to be disputed again. */
export function WithdrawDisputeDialog({
  dispute,
  open,
  onOpenChange,
}: {
  dispute: DisputeDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const patch = usePatchDisputeMutation(dispute.uuid);
  const form = useForm<{ reason: string }>({
    resolver: zodResolver(withdrawSchema),
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    if (open) form.reset({ reason: "" });
  }, [open, form]);

  const onSubmit = form.handleSubmit((values) => {
    patch.mutate(
      { status: "withdrawn", reason: values.reason.trim() },
      {
        onSuccess: () => {
          showSuccessToast(`Withdrew ${dispute.number}`);
          onOpenChange(false);
        },
      },
    );
  });

  const pending = patch.isPending;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={`Withdraw ${dispute.number}?`}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId="withdraw-dispute-form"
          onCancel={() => onOpenChange(false)}
          submitLabel="Withdraw"
          pendingLabel="Withdrawing…"
          destructive
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id="withdraw-dispute-form"
          onSubmit={onSubmit}
          className="flex flex-col gap-3"
          noValidate
        >
          <p className="text-sm text-label-secondary">
            The DataQs request is withdrawn too, and the record can be disputed again.
          </p>
          <EditTextareaField
            control={form.control}
            name="reason"
            label="Why it is withdrawn"
            disabled={pending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
