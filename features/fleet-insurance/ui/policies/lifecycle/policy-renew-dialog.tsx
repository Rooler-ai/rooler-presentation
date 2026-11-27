"use client";

import { useEffect } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { PolicyRead } from "@/shared/api/generated/models";
import {
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditSwitchField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useRenewPolicyMutation } from "../../../hooks/use-policy-lifecycle";
import {
  renewFormSchema,
  renewFormToBody,
  renewToForm,
  type RenewFormValues,
} from "./lifecycle-forms";

const FORM_ID = "insurance-policy-renew-form";

export interface PolicyRenewDialogProps {
  policy: PolicyRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRenewed?: (newPolicyUuid: string) => void;
}

/** The next term: a new policy that replaces this one. */
export function PolicyRenewDialog({
  policy,
  open,
  onOpenChange,
  onRenewed,
}: PolicyRenewDialogProps) {
  const renew = useRenewPolicyMutation();
  const form = useForm<RenewFormValues>({
    resolver: zodResolver(renewFormSchema) as unknown as Resolver<RenewFormValues>,
    defaultValues: renewToForm(policy),
  });
  const { reset, control } = form;
  const effectiveOn = useWatch({ control, name: "effective_on" });

  useEffect(() => {
    if (open) reset(renewToForm(policy));
  }, [open, policy, reset]);

  const onSubmit = (values: RenewFormValues) => {
    renew.mutate(
      { policyUuid: policy.uuid, body: renewFormToBody(values) },
      {
        onSuccess: (next) => {
          showSuccessToast("Policy renewed");
          onOpenChange(false);
          onRenewed?.(next.uuid);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't renew the policy."),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Renew policy"
      size="md"
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          isPending={renew.isPending}
          submitLabel="Renew"
          pendingLabel="Renewing…"
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3">
          <EditFieldRow>
            <EditDateField control={control} name="effective_on" label="New term starts" required />
            <EditDateField
              control={control}
              name="expires_on"
              label="New term ends"
              min={effectiveOn || undefined}
              required
            />
          </EditFieldRow>
          <div className="flex flex-col gap-1">
            <EditTextField
              control={control}
              name="policy_number"
              label="New policy number"
              placeholder={policy.policy_number ?? undefined}
            />
            <p className="text-xs/4 font-medium text-label-tertiary">
              Leave empty to keep the current number.
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <EditEntityField
              control={control}
              name="insurer_vendor_uuid"
              label="New insurer"
              entityType="vendor"
            />
            <p className="text-xs/4 font-medium text-label-tertiary">
              Leave empty to stay with {policy.insurer?.name ?? policy.insurer_name}.
            </p>
          </div>
          <EditSwitchField
            control={control}
            name="copy_coverages"
            label="Copy the coverages"
            description="Their limits, deductibles and terms. You can change them on the new policy."
          />
          <p className="text-sm/5 font-medium text-label-secondary">
            The agent, the reporting setup, the notice contact and the new-unit window always carry
            over. This policy keeps covering until its own term ends.
          </p>
        </form>
      </Form>
    </FormModal>
  );
}
