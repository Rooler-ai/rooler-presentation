"use client";

import type { UseFormReturn } from "react-hook-form";

import type { EditVendorBillingAddressFormValues } from "@/shared/schemas";
import { EditCardShell, EditFieldRow, EditTextField } from "@/shared/ui";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/shared/ui/components/form";
import { Switch } from "@/shared/ui/components/switch";
import { IconMarkerPin04 } from "@/shared/ui/icons";

/**
 * "Billing Address" edit-mode card of the vendor detail page. While "Same as
 * address" is on, the backend mirrors the primary address and these fields
 * are disabled read-only mirrors — same precedent as
 * `VendorBillingAddressSection` (the section this replaces). Uncheck to type
 * a distinct billing address.
 */
export function VendorBillingAddressEditCard({
  form,
}: {
  form: UseFormReturn<EditVendorBillingAddressFormValues>;
}) {
  const sameAsAddress = form.watch("same_as_address");

  return (
    <EditCardShell
      icon={IconMarkerPin04}
      title="Billing Address"
      className="px-4 py-3"
      hint={
        sameAsAddress ? "Mirrors the primary address. Uncheck to enter a different one." : undefined
      }
    >
      <Form {...form}>
        <FormField
          control={form.control}
          name="same_as_address"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between gap-2 rounded-[10px] border border-line px-3 py-2.5">
              <FormLabel className="text-sm font-medium text-label">Same as address</FormLabel>
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
            </FormItem>
          )}
        />
        <EditFieldRow>
          <EditTextField
            control={form.control}
            name="address_line1"
            label="Address line 1"
            disabled={sameAsAddress}
          />
          <EditTextField
            control={form.control}
            name="address_line2"
            label="Address line 2"
            disabled={sameAsAddress}
          />
        </EditFieldRow>
        <EditFieldRow>
          <EditTextField control={form.control} name="city" label="City" disabled={sameAsAddress} />
          <EditTextField
            control={form.control}
            name="state"
            label="State"
            disabled={sameAsAddress}
          />
        </EditFieldRow>
        <EditFieldRow>
          <EditTextField
            control={form.control}
            name="postal_code"
            label="Postal code"
            disabled={sameAsAddress}
          />
          <EditTextField
            control={form.control}
            name="country"
            label="Country"
            disabled={sameAsAddress}
          />
        </EditFieldRow>
      </Form>
    </EditCardShell>
  );
}
