"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useForm,
  useWatch,
  type FieldErrors,
  type Resolver,
  type UseFormReturn,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { safetyKeys } from "@/entities/safety";
import { CLAIM_FILE_REF, toCreatePayload, useCreateClaimMutation } from "@/features/claims";
import { useDriverDetailQuery } from "@/features/drivers";
import { firstFormErrorMessage } from "@/shared/lib";
import { getDuplicateNumberError } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  useScopeKey,
  useSingleCompanyId,
  useResetOnCompanyChange,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import {
  CompanyField,
  CreatePageCard,
  CreatePageFooter,
  setCompanyChoiceError,
  showApiErrorToast,
  useScopedRouter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import {
  CLAIM_UNIT_FIELDS,
  manualClaimFormSchema,
  type ManualClaimFormValues,
} from "../model/claim-create-forms";

import {
  ClaimantSection,
  ClaimSection,
  CompanyFirstHint,
  DriversEquipmentSection,
  FinancialsSection,
  IncidentSection,
  InjurySection,
} from "./claim-form-sections";

const DEFAULT_VALUES: ManualClaimFormValues = {
  company_uuid: "",
  external_number: "",
  claim_type: "",
  direction: "against_us",
  title: "",
  file_ref: "",
  incident_date: "",
  incident_time: "",
  next_action_date: "",
  received_at: "",
  lat: null,
  lng: null,
  full_address: "",
  load_uuid: null,
  first_driver_uuid: null,
  second_driver_uuid: null,
  truck_uuid: null,
  trailer_uuid: null,
  claimant_contact_uuid: null,
  claimant_name: "",
  claimant_organization: "",
  claimant_phone_or_email: "",
  amount_claimed: "",
  amount_recovering: "",
  entered_late: false,
  start_stage_key: "",
  injury_description: "",
  first_care: "",
  hospitalized: false,
  employment: "",
  coverage: "",
};

/** A company driver is an employee; a lease or owner-operator isn't (`ContractType`). */
const EMPLOYEE_CONTRACT_TYPES = new Set(["company_cpm", "company_percentage"]);

/**
 * Picking the first driver fills his assigned truck (when no truck is picked)
 * and, on a driver injury, whether he is an employee or an owner-operator and
 * who covers him (when not answered yet) — read off the driver's record, the
 * way the driver page shows his current truck and contract.
 */
function useFillFromDriver(form: UseFormReturn<ManualClaimFormValues>) {
  const { control, getValues, setValue } = form;
  const driverUuid = useWatch({ control, name: "first_driver_uuid" }) || null;
  const { data: driver } = useDriverDetailQuery(driverUuid);
  const filledFor = useRef<string | null>(null);

  useEffect(() => {
    if (!driver || driver.uuid !== driverUuid || filledFor.current === driver.uuid) return;
    filledFor.current = driver.uuid;
    if (!getValues("truck_uuid") && driver.current_truck?.uuid) {
      setValue("truck_uuid", driver.current_truck.uuid, { shouldDirty: true });
    }
    if (driver.driver_contract_type && !getValues("employment")) {
      const employee = EMPLOYEE_CONTRACT_TYPES.has(driver.driver_contract_type);
      setValue("employment", employee ? "employee" : "owner_operator", { shouldDirty: true });
      if (!getValues("coverage")) {
        setValue("coverage", employee ? "workers_comp" : "occupational_accident", {
          shouldDirty: true,
        });
      }
    }
  }, [driver, driverUuid, getValues, setValue]);
}

/**
 * Manual Create tab (Figma 2602:50291) — `ClaimCreate` on one card: the claim
 * itself (type, direction, the file it joins, "Entered late?"), drivers &
 * equipment, the incident, the injury questions on a driver injury, the
 * claimant and the one amount. It is not paged: the card grows and the page
 * scrolls, so nothing is hidden behind a Next.
 *
 * Type and Incident date are required (and Date received on cargo) — the rest
 * can be filled in later from the claim page, which is where a successful save
 * lands. Opened from a crash (`crashUuid`) or an incident file
 * (`incidentFileUuid`), the File field starts on it.
 */
export function ManualCreateForm({
  switcher,
  onCancel,
  crashUuid = null,
  incidentFileUuid = null,
}: {
  switcher: ReactNode;
  onCancel: () => void;
  crashUuid?: string | null;
  incidentFileUuid?: string | null;
}) {
  const canCreateClaim = useCan(PERMISSIONS.CLAIM_CREATE);
  const router = useScopedRouter();
  const createClaim = useCreateClaimMutation();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  const singleCompanyId = useSingleCompanyId();
  const form = useForm<ManualClaimFormValues>({
    resolver: zodResolver(manualClaimFormSchema) as unknown as Resolver<ManualClaimFormValues>,
    defaultValues: {
      ...DEFAULT_VALUES,
      file_ref: crashUuid
        ? CLAIM_FILE_REF.crash(crashUuid)
        : incidentFileUuid
          ? CLAIM_FILE_REF.file(incidentFileUuid)
          : "",
    },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { control, handleSubmit, setError, setFocus, setValue, formState } = form;
  const isSubmitting = formState.isSubmitting || createClaim.isPending;
  const companyUuid = useTargetCompanyUuid(useWatch({ control, name: "company_uuid" }) || null);

  // A driver or unit picked for one company is a 400 under another, so the
  // operator's company change (not the field's own preset) empties them.
  useResetOnCompanyChange(form, CLAIM_UNIT_FIELDS, null);
  useFillFromDriver(form);

  const onSubmit = useCallback(
    async (values: ManualClaimFormValues) => {
      try {
        const created = await createClaim.mutateAsync(
          withCompanyUuid(toCreatePayload(values), values.company_uuid, singleCompanyId),
        );
        if (values.file_ref) {
          // The crash now shows its claim and its file the new matter; realtime
          // is off, so refetch them here.
          for (const root of ["crashes", "incident_files"] as const) {
            void queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, root) });
          }
        }
        showSuccessToast("Claim created");
        router.push(`/safety/claims/${created.uuid}`);
      } catch (error: unknown) {
        // A reference someone else already used comes back as a 409 naming the
        // field — mark it and put the cursor there instead of a toast the user
        // has to translate into an edit.
        const duplicate = getDuplicateNumberError(error);
        if (duplicate?.field === "external_number" || duplicate?.field === "claim_id") {
          setError("external_number", { type: "server", message: duplicate.message });
          setFocus("external_number");
          return;
        }
        if (!setCompanyChoiceError(error, setError)) showApiErrorToast(error);
      }
    },
    [createClaim, queryClient, router, scopeKey, setError, setFocus, singleCompanyId],
  );

  /**
   * A submit blocked by validation sends nothing, which reads as a dead button
   * when the offending field is scrolled out of the card. Say what stopped it.
   */
  const onInvalid = useCallback((errors: FieldErrors<ManualClaimFormValues>) => {
    showErrorToast(firstFormErrorMessage(errors) ?? "Check the highlighted fields");
  }, []);

  return (
    <Form {...form}>
      <form
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        className="flex min-h-0 w-full flex-1 flex-col"
        noValidate
      >
        <CreatePageCard>
          {switcher}

          <CompanyField variant="floating" className="w-full" />
          <CompanyFirstHint companyUuid={companyUuid} />
          <ClaimSection control={control} companyUuid={companyUuid} />
          <DriversEquipmentSection control={control} companyUuid={companyUuid} />
          <IncidentSection control={control} setValue={setValue} />
          <InjurySection control={control} />
          <ClaimantSection control={control} />
          <FinancialsSection control={control} />
        </CreatePageCard>

        {canCreateClaim ? (
          <CreatePageFooter
            submitLabel="Create Claim"
            disabled={isSubmitting}
            isSubmitting={isSubmitting}
            onCancel={onCancel}
          />
        ) : null}
      </form>
    </Form>
  );
}
