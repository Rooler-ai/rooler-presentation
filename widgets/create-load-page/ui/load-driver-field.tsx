"use client";

import { useEffect, useRef } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { useTargetCompanyUuid } from "@/shared/tenancy";
import { EditEntityField } from "@/shared/ui";

/** The two values of a create-load form this field reads and writes. */
type LoadCompanyDriverValues = { company_uuid: string; primary_driver_uuid: string };

/**
 * The load's driver, scoped to the form's company: the picker lists that
 * company's drivers only and stays disabled until one is chosen under several
 * selected companies. Changing the company clears the driver — one of the old
 * company cannot drive a load of the new one (the backend refuses it). Needs
 * the form's `FormProvider` above it, next to a `<CompanyField />`.
 */
export function LoadDriverField({ required }: { required?: boolean }) {
  const { control, getValues, setValue } = useFormContext<LoadCompanyDriverValues>();
  const picked = useWatch({ control, name: "company_uuid" });
  const companyUuid = useTargetCompanyUuid(picked || null);

  const previous = useRef(companyUuid);
  useEffect(() => {
    if (previous.current === companyUuid) return;
    previous.current = companyUuid;
    if (getValues("primary_driver_uuid")) {
      setValue("primary_driver_uuid", "", { shouldValidate: true });
    }
  }, [companyUuid, getValues, setValue]);

  return (
    <EditEntityField
      control={control}
      name="primary_driver_uuid"
      label="Driver"
      entityType="driver"
      params={{ requireActiveContract: true, companyUuid: companyUuid ?? undefined }}
      disabled={!companyUuid}
      required={required}
    />
  );
}
