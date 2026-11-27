"use client";

import type { UseFormReturn } from "react-hook-form";

import type { EditVendorAddressFormValues } from "@/shared/schemas";
import { EditCardShell, EditFieldRow, EditTextField } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { IconMarkerPin01 } from "@/shared/ui/icons";

/** "Address" edit-mode card of the vendor detail page. */
export function VendorAddressEditCard({
  form,
}: {
  form: UseFormReturn<EditVendorAddressFormValues>;
}) {
  return (
    // Lines up with the `InfoGridCard`s it shares a row with.
    <EditCardShell icon={IconMarkerPin01} title="Address" className="px-4 py-3">
      <Form {...form}>
        <EditFieldRow>
          <EditTextField control={form.control} name="address_line1" label="Address line 1" />
          <EditTextField control={form.control} name="address_line2" label="Address line 2" />
        </EditFieldRow>
        <EditFieldRow>
          <EditTextField control={form.control} name="city" label="City" />
          <EditTextField control={form.control} name="state" label="State" />
        </EditFieldRow>
        <EditFieldRow>
          <EditTextField control={form.control} name="postal_code" label="Postal code" />
          <EditTextField control={form.control} name="country" label="Country" />
        </EditFieldRow>
      </Form>
    </EditCardShell>
  );
}
