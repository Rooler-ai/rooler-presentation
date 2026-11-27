"use client";

import type { UseFormReturn } from "react-hook-form";

import type { EditBrokerAddressFormValues } from "@/shared/schemas";
import { EditCardShell, EditFieldRow, EditTextField } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { IconMarkerPin01 } from "@/shared/ui/icons";

/**
 * "Address" edit-mode card of the broker detail page. `full_address` is
 * server-computed from these fields — always read-only, in both view and
 * edit mode, so it has no field here.
 */
export function BrokerAddressEditCard({
  form,
}: {
  form: UseFormReturn<EditBrokerAddressFormValues>;
}) {
  return (
    <EditCardShell
      icon={IconMarkerPin01}
      title="Address"
      hint="Full address is computed and read-only."
      // Lines up with the Billing `InfoGridCard` it shares a row with.
      className="px-4 py-3"
    >
      <Form {...form}>
        <EditFieldRow>
          <EditTextField control={form.control} name="address_line1" label="Address line 1" />
          <EditTextField control={form.control} name="address_line2" label="Address line 2" />
        </EditFieldRow>
        <EditFieldRow>
          <EditTextField control={form.control} name="city" label="City" />
          <EditTextField control={form.control} name="state" label="State" />
        </EditFieldRow>
        <EditTextField control={form.control} name="postal_code" label="Postal code" />
      </Form>
    </EditCardShell>
  );
}
