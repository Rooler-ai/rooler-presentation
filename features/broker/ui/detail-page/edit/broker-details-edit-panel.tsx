"use client";

import type { UseFormReturn } from "react-hook-form";

import type { EditBrokerContactFormValues, EditBrokerGeneralFormValues } from "@/shared/schemas";
import {
  DetailSideCard,
  EditFieldRow,
  EditPhoneField,
  EditSelectField,
  EditTextField,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { BROKER_DETAIL_STATUS_OPTIONS } from "../../../model";

const STATUS_OPTIONS = BROKER_DETAIL_STATUS_OPTIONS.map((entry) => ({
  value: entry.value,
  label: entry.label,
}));

/**
 * Edit-mode counterpart of `BrokerDetailsCard`, in the same rail slot and the
 * same card chrome so pressing Edit rewrites the fields in place instead of
 * moving them to another column.
 *
 * Carries both the General and Contact forms — the view card merged those two
 * sections into one, and splitting them back apart here would put the same
 * field in a different place in each mode. Created / Updated / Credit rating
 * are server-derived and Tags write immediately through `TagControl`, so none
 * of them has a field.
 */
export function BrokerDetailsEditPanel({
  generalForm,
  contactForm,
}: {
  generalForm: UseFormReturn<EditBrokerGeneralFormValues>;
  contactForm: UseFormReturn<EditBrokerContactFormValues>;
}) {
  return (
    <DetailSideCard title="Broker Details" contentClassName="gap-1.5">
      <Form {...generalForm}>
        <EditTextField control={generalForm.control} name="name" label="Broker name" required />
        <EditFieldRow>
          <EditTextField control={generalForm.control} name="mc_number" label="MC number" />
          <EditSelectField
            control={generalForm.control}
            name="status"
            label="Status"
            options={STATUS_OPTIONS}
          />
        </EditFieldRow>
        <EditTextField
          control={generalForm.control}
          name="credit_score"
          label="Credit score"
          inputMode="numeric"
        />
      </Form>

      <Form {...contactForm}>
        <EditTextField control={contactForm.control} name="email" label="Email" />
        <EditPhoneField control={contactForm.control} name="phone" label="Phone" />
        <EditTextField control={contactForm.control} name="website_url" label="Website" />
      </Form>
    </DetailSideCard>
  );
}
