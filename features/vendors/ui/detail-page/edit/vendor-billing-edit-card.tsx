"use client";

import type { UseFormReturn } from "react-hook-form";

import type { EditVendorBillingFormValues } from "@/shared/schemas";
import { EditCardShell, EditFieldRow, EditSelectField, EditTextField } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { IconCreditCard02 } from "@/shared/ui/icons";
import { PAYMENT_METHOD_OPTIONS } from "@/entities/vendor";

const METHOD_OPTIONS = PAYMENT_METHOD_OPTIONS.map((entry) => ({
  value: entry.value,
  label: entry.label,
}));

/** "Billing" edit-mode card of the vendor detail page — tax id, payment terms/method, notes. */
export function VendorBillingEditCard({
  form,
}: {
  form: UseFormReturn<EditVendorBillingFormValues>;
}) {
  return (
    <EditCardShell icon={IconCreditCard02} title="Billing" className="px-4 py-3">
      <Form {...form}>
        <EditFieldRow>
          <EditTextField control={form.control} name="tax_id" label="Tax ID (EIN / SSN)" />
          <EditTextField
            control={form.control}
            name="payment_terms_days"
            label="Payment terms (days)"
            inputMode="numeric"
          />
        </EditFieldRow>
        <EditSelectField
          control={form.control}
          name="payment_method"
          label="Payment method"
          options={METHOD_OPTIONS}
        />
        <EditTextField control={form.control} name="notes" label="Notes" />
      </Form>
    </EditCardShell>
  );
}
