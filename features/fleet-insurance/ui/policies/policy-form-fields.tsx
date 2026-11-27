"use client";

import { useEffect, useMemo, useRef } from "react";
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form";

import type { PolicyRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { INSURANCE_COVERAGE_UNSET, type InsurancePolicyEditFormValues } from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  EditSwitchField,
  EditTextareaField,
  EditTextField,
} from "@/shared/ui";

import { useNoticeContactsQuery } from "../../hooks/use-coverages";
import { FormCheckboxField } from "../form-checkbox-field";
import { PolicyVendorField } from "./policy-vendor-field";

const BASIS_OPTIONS = [
  { value: INSURANCE_COVERAGE_UNSET, label: "Not set" },
  { value: "scheduled", label: "Listed units: the insurer keeps a list" },
  { value: "reporter", label: "Reports usage: sent to the insurer regularly" },
];

const digitsOnly = (raw: string) => raw.replace(/\D/g, "").slice(0, 3);

/**
 * Every policy-level field, for the create page and the detail page's edit.
 * `policy` is the one being edited (null when creating): its saved contact stays
 * pickable and its new-truck confirmation shows. `companyUuid` is the company
 * the policy belongs to, or is being added under (null until one is chosen): only
 * that company's contacts can be saved on it. Render inside `<Form>`.
 */
export function PolicyFormFields({
  control,
  setValue,
  policy,
  companyUuid,
  disabled,
}: {
  control: Control<InsurancePolicyEditFormValues>;
  setValue: UseFormSetValue<InsurancePolicyEditFormValues>;
  policy: PolicyRead | null;
  companyUuid: string | null;
  disabled?: boolean;
}) {
  const contacts = useNoticeContactsQuery(companyUuid);
  const effectiveOn = useWatch({ control, name: "effective_on" });

  const contactOptions = useMemo(() => {
    const options = [
      { value: INSURANCE_COVERAGE_UNSET, label: "No contact" },
      ...(contacts.data ?? []).map((contact) => ({
        value: contact.uuid,
        label: `${contact.name} · ${contact.company_name}`,
      })),
    ];
    const current = policy?.notice_contact_uuid;
    if (current && !options.some((option) => option.value === current)) {
      options.push({
        value: current,
        label: policy?.notice_contact_name ?? policy?.notice_contact_email ?? "Saved contact",
      });
    }
    return options;
  }, [contacts.data, policy]);

  // A contact picked under another company would be refused on save.
  const previousCompany = useRef(companyUuid);
  useEffect(() => {
    if (previousCompany.current === companyUuid) return;
    previousCompany.current = companyUuid;
    setValue("notice_contact_uuid", INSURANCE_COVERAGE_UNSET, { shouldDirty: true });
  }, [companyUuid, setValue]);

  const pick = (name: "insurer_vendor_uuid" | "agent_vendor_uuid") => (vendorUuid: string) =>
    setValue(name, vendorUuid, { shouldDirty: true, shouldValidate: true });

  return (
    <>
      <EditFieldRow>
        <PolicyVendorField
          control={control}
          name="insurer_vendor_uuid"
          label="Insurer"
          // A prefilled policy has no insurer yet, and may be saved without one.
          required={!policy || Boolean(policy.insurer)}
          disabled={disabled}
          addTitle="Add an insurer"
          onAdded={pick("insurer_vendor_uuid")}
        />
        <PolicyVendorField
          control={control}
          name="agent_vendor_uuid"
          label="Agent or broker"
          disabled={disabled}
          addTitle="Add an agent or broker"
          onAdded={pick("agent_vendor_uuid")}
        />
      </EditFieldRow>
      <EditFieldRow>
        <EditTextField
          control={control}
          name="policy_number"
          label="Policy number"
          disabled={disabled}
        />
        <EditTextField
          control={control}
          name="naic_number"
          label="NAIC number"
          disabled={disabled}
        />
      </EditFieldRow>
      <EditTextField
        control={control}
        name="insurer_name"
        label="Insurer name as printed"
        placeholder="Only if different from the vendor's name"
        disabled={disabled}
      />
      <EditFieldRow>
        <EditDateField control={control} name="effective_on" label="Starts" disabled={disabled} />
        <EditDateField
          control={control}
          name="expires_on"
          label="Expires"
          min={effectiveOn || undefined}
          disabled={disabled}
        />
      </EditFieldRow>
      <EditSelectField
        control={control}
        name="basis"
        label="How units are covered"
        options={BASIS_OPTIONS}
        disabled={disabled}
      />

      <p className="pt-2 text-sm/5 font-semibold text-label">New trucks and trailers</p>
      <EditTextField
        control={control}
        name="newly_acquired_days"
        label="Days to report a new unit"
        placeholder={policy ? undefined : "Leave empty until you've checked the policy"}
        inputMode="numeric"
        sanitize={digitsOnly}
        disabled={disabled}
      />
      {policy ? (
        <FormCheckboxField
          control={control}
          name="newly_acquired_confirmed"
          label="I checked these days against the policy"
          disabled={disabled}
          hint={
            policy.newly_acquired_confirmed_at
              ? `Checked ${formatDateTime(policy.newly_acquired_confirmed_at)}.`
              : "Not checked yet: 30 days is only the usual default."
          }
        />
      ) : null}
      <EditSwitchField
        control={control}
        name="new_unit_block"
        label="Block dispatch until the insurer confirms a new unit"
        description="Off: a unit that's late only shows a warning."
        disabled={disabled}
      />
      <EditSelectField
        control={control}
        name="notice_contact_uuid"
        label="Who hears about units and reports"
        options={contactOptions}
        disabled={disabled || (!policy && !companyUuid)}
      />
      <EditTextareaField control={control} name="notes" label="Notes" disabled={disabled} />
    </>
  );
}
