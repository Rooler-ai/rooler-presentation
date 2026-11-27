"use client";

import type { UseFormReturn } from "react-hook-form";

import type { EditWorkOrderBillingFormValues } from "@/shared/schemas";
import {
  EditCardShell,
  EditEntityField,
  EditFieldRow,
  EditSelectField,
  EditTextField,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { IconReceiptCheck } from "@/shared/ui/icons";

import { PAYMENT_TYPE_OPTIONS } from "../../../model/status-config";

/**
 * "Billing" edit-mode card of the work order detail page — vendor and
 * payment identifiers only. Bill and the totals are always read-only
 * (view-mode `WorkOrderBillingCard` / the Line Items totals), so they have
 * no field here.
 */
export function WorkOrderBillingEditCard({
  form,
}: {
  form: UseFormReturn<EditWorkOrderBillingFormValues>;
}) {
  return (
    <EditCardShell
      icon={IconReceiptCheck}
      title="Billing"
      hint="Bill and totals are computed and read-only."
    >
      <Form {...form}>
        <EditEntityField
          control={form.control}
          name="vendor_uuid"
          label="Vendor"
          entityType="vendor"
        />
        <EditSelectField
          control={form.control}
          name="payment_type"
          label="Payment type"
          options={PAYMENT_TYPE_OPTIONS}
        />
        <EditFieldRow>
          <EditTextField control={form.control} name="invoice_id" label="Invoice ID" />
          <EditTextField control={form.control} name="reference_number" label="Reference number" />
        </EditFieldRow>
      </Form>
    </EditCardShell>
  );
}
