"use client";

import { useWatch, type Control } from "react-hook-form";

import type { InsuranceCertificateFormValues } from "@/shared/schemas";
import { EditFieldRow, EditTextField } from "@/shared/ui";

import type { CertificateProducer } from "../../model/certificate";
import { FormCheckboxField } from "../form-checkbox-field";

/**
 * The producer (the agency that issued the certificate) as the notice
 * contact: ticked, it becomes the notice contact of every saved coverage that
 * has none (`notice_contact`) — the insurance contact with the same email if
 * there is one, else a new one.
 */
export function CertificateNoticeContact({
  control,
  producer,
  disabled,
}: {
  control: Control<InsuranceCertificateFormValues>;
  producer: CertificateProducer | null | undefined;
  disabled: boolean;
}) {
  const use = useWatch({ control, name: "notice.use" });
  return (
    <div className="flex w-full flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-col">
        <h3 className="text-base/6 font-semibold text-label">Notice contact</h3>
        <p className="text-sm/5 font-medium text-label-tertiary">
          {producer?.agency
            ? `The agency on the certificate: ${producer.agency}${producer.address ? `, ${producer.address}` : ""}.`
            : "No agency was read — type the contact in, or leave this off."}
        </p>
      </div>
      <FormCheckboxField
        control={control}
        name="notice.use"
        label="Send unit notices to this contact"
        hint="Becomes the notice contact of every saved coverage that doesn't have one yet. An insurance contact with this email is reused; otherwise it's added to your contacts."
        disabled={disabled}
      />
      {use ? (
        <>
          <EditFieldRow className="flex-col sm:flex-row">
            <EditTextField
              control={control}
              name="notice.company_name"
              label="Agency"
              required
              disabled={disabled}
            />
            <EditTextField
              control={control}
              name="notice.name"
              label="Contact name"
              required
              disabled={disabled}
            />
          </EditFieldRow>
          <EditFieldRow className="flex-col sm:flex-row">
            <EditTextField
              control={control}
              name="notice.email"
              label="Email"
              required
              disabled={disabled}
            />
            <EditTextField
              control={control}
              name="notice.phone"
              label="Phone"
              disabled={disabled}
            />
          </EditFieldRow>
        </>
      ) : null}
    </div>
  );
}
