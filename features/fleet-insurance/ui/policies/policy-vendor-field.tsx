"use client";

import { useState } from "react";
import {
  useForm,
  type Control,
  type FieldPath,
  type FieldValues,
  type Resolver,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  insurancePolicyVendorFormSchema,
  type InsurancePolicyVendorFormValues,
} from "@/shared/schemas";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  EditEntityField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useAddPolicyVendorMutation } from "../../hooks/use-policies";

const FORM_ID = "insurance-policy-add-vendor-form";

/** A small `POST /vendors` dialog: the insurer or agent that isn't on the vendor list yet. */
export function AddVendorDialog({
  open,
  onOpenChange,
  title,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  onAdded: (vendorUuid: string) => void;
}) {
  const add = useAddPolicyVendorMutation();
  const form = useForm<InsurancePolicyVendorFormValues>({
    resolver: zodResolver(
      insurancePolicyVendorFormSchema,
    ) as unknown as Resolver<InsurancePolicyVendorFormValues>,
    defaultValues: { name: "", email: "", phone: "" },
  });

  const close = (next: boolean) => {
    if (!next) form.reset();
    onOpenChange(next);
  };

  const onSubmit = (values: InsurancePolicyVendorFormValues) => {
    add.mutate(
      {
        name: values.name,
        vendor_type: "insurance",
        email: values.email || null,
        phone: values.phone || null,
      },
      {
        onSuccess: (vendor) => {
          showSuccessToast(`${vendor.name} added to vendors`);
          onAdded(vendor.uuid);
          close(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't add the vendor."),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={close}
      title={title}
      footer={
        <FormModalFooter
          formId={FORM_ID}
          submitLabel="Add vendor"
          pendingLabel="Adding…"
          isPending={add.isPending}
          onCancel={() => close(false)}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          // Rendered inside the policy form's tree: keep this submit from reaching it.
          onSubmit={(event) => {
            event.stopPropagation();
            void form.handleSubmit(onSubmit)(event);
          }}
          className="flex flex-col gap-1.5"
        >
          <EditTextField control={form.control} name="name" label="Name" required />
          <EditTextField control={form.control} name="email" label="Email" />
          <EditTextField control={form.control} name="phone" label="Phone" />
        </form>
      </Form>
    </FormModal>
  );
}

/**
 * Pick a vendor, with a way to add a missing one (it is then selected). Used
 * for the insurer and the agent.
 */
export function PolicyVendorField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  disabled,
  addTitle,
  onAdded,
}: {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  required?: boolean;
  disabled?: boolean;
  addTitle: string;
  onAdded: (vendorUuid: string) => void;
}) {
  const canAdd = useCan(PERMISSIONS.VENDOR_CREATE);
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <EditEntityField
        control={control}
        name={name}
        label={label}
        entityType="vendor"
        required={required}
        disabled={disabled}
      />
      {canAdd && !disabled ? (
        <button
          type="button"
          className="self-start text-xs/4 font-medium text-label-secondary underline"
          onClick={() => setOpen(true)}
        >
          Not on the list? Add a vendor
        </button>
      ) : null}
      {canAdd ? (
        <AddVendorDialog open={open} onOpenChange={setOpen} title={addTitle} onAdded={onAdded} />
      ) : null}
    </div>
  );
}
