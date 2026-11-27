"use client";

import type { UseFormReturn } from "react-hook-form";

import { VENDOR_TYPE_OPTIONS } from "@/entities/vendor";
import type { EditVendorContactFormValues, EditVendorGeneralFormValues } from "@/shared/schemas";
import { DetailSideCard, EditPhoneField, EditSelectField, EditTextField } from "@/shared/ui";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/shared/ui/components/form";
import { Switch } from "@/shared/ui/components/switch";

const TYPE_OPTIONS = VENDOR_TYPE_OPTIONS.map((entry) => ({
  value: entry.value,
  label: entry.label,
}));

/**
 * Edit-mode counterpart of `VendorDetailsCard`, in the same rail slot and card
 * chrome so pressing Edit rewrites the fields in place — the broker page's
 * `BrokerDetailsEditPanel` pattern.
 *
 * Carries both the General and Contact forms, since the view card merged the
 * two sections. Created / Updated / App-linked are server-derived and have no
 * field. No shared boolean edit-field exists, so the Active switch is local.
 */
export function VendorDetailsEditPanel({
  generalForm,
  contactForm,
}: {
  generalForm: UseFormReturn<EditVendorGeneralFormValues>;
  contactForm: UseFormReturn<EditVendorContactFormValues>;
}) {
  return (
    <DetailSideCard title="Vendor details" contentClassName="gap-1.5">
      <Form {...generalForm}>
        <EditTextField control={generalForm.control} name="name" label="Vendor name" required />
        <EditSelectField
          control={generalForm.control}
          name="vendor_type"
          label="Type"
          options={TYPE_OPTIONS}
        />
        <FormField
          control={generalForm.control}
          name="is_active"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between gap-2 rounded-[10px] border border-line px-3 py-2.5">
              <FormLabel className="text-sm font-medium text-label">Active</FormLabel>
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
            </FormItem>
          )}
        />
      </Form>

      <Form {...contactForm}>
        <EditTextField control={contactForm.control} name="email" label="Email" />
        <EditPhoneField control={contactForm.control} name="phone" label="Phone" />
      </Form>
    </DetailSideCard>
  );
}
