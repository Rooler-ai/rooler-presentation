"use client";

import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { DriverRead, DriverUpdate } from "@/shared/api/generated/models";
import {
  editDriverAssignmentsFormSchema,
  editDriverComplianceFormSchema,
  editDriverContactFormSchema,
  editDriverFuelCardFormSchema,
  editDriverPersonalFormSchema,
  editDriverPreferencesFormSchema,
  type EditDriverAssignmentsFormValues,
  type EditDriverComplianceFormValues,
  type EditDriverContactFormValues,
  type EditDriverFuelCardFormValues,
  type EditDriverPersonalFormValues,
  type EditDriverPreferencesFormValues,
} from "@/shared/schemas";
import {
  driverContractFormSchema,
  driverContractFormValuesToCreate,
  driverContractFormValuesToUpdate,
  driverContractToFormValues,
  type DriverContractFormValues,
} from "@/shared/schemas/driver-contract-form.schema";
import { reassignTitle, showErrorToast, useReassignConfirm } from "@/shared/ui";

import { useDriverComplianceQuery } from "../../../hooks/use-driver-compliance";
import {
  useDriverActiveContractQuery,
  useDriverEmergencyContactQuery,
  useDriverFuelCardQuery,
} from "../../../hooks/use-driver-related-records";
import { useSaveDriverEditsMutation } from "../../../hooks/use-save-driver-edits-mutation";
import { isPoolAsset } from "@/shared/lib";
import {
  contactFormValuesToCreate,
  diffAssignmentsValues,
  diffComplianceValues,
  diffContactValues,
  diffFuelCardValues,
  diffPersonalValues,
  diffPreferencesValues,
  isEmptyPatch,
  stripEmploymentTerms,
  toAssignmentsFormValues,
  toComplianceFormValues,
  toContactFormValues,
  toFuelCardFormValues,
  toPersonalFormValues,
  toPreferencesFormValues,
} from "../../../lib/driver-edit-forms";
import { isNotFoundError } from "@/shared/lib/errors";

/**
 * Edit-mode controller of the driver detail page (Figma 1660:118675): owns one
 * form per card, seeds them on entry, and on Save validates everything, diffs
 * each card against its source record and fires only the endpoints that
 * changed. Related-record queries reuse the view-mode cards' caches (React
 * Query dedupes) and keep them alive while those cards are unmounted.
 *
 * A pool driver (`company: null`, ADR 0007) has no employer: equipment and
 * dispatcher pointers (400), the six employment terms (409), the contract
 * (400) and a first compliance record (404) are all company work, so their
 * cards show why instead of forms and the Save never sends them. Personal
 * fields, an existing compliance record, the contact and the fuel card stay.
 */
export function useDriverEditMode(driver: DriverRead | undefined) {
  const [isEditing, setIsEditing] = useState(false);
  const isPool = isPoolAsset(driver);

  const driverUuid = driver?.uuid ?? null;
  const contractQuery = useDriverActiveContractQuery(driverUuid);
  const { data: fuelCard } = useDriverFuelCardQuery(driverUuid);
  const complianceQuery = useDriverComplianceQuery(driverUuid);
  const contactQuery = useDriverEmergencyContactQuery(driverUuid);
  const contract = contractQuery.data;
  const compliance = complianceQuery.data;
  const contact = contactQuery.data;

  const personalForm = useForm<EditDriverPersonalFormValues>({
    resolver: zodResolver(
      editDriverPersonalFormSchema,
    ) as unknown as Resolver<EditDriverPersonalFormValues>,
    defaultValues: driver ? toPersonalFormValues(driver) : undefined,
  });
  const assignmentsForm = useForm<EditDriverAssignmentsFormValues>({
    resolver: zodResolver(editDriverAssignmentsFormSchema),
    defaultValues: driver ? toAssignmentsFormValues(driver) : undefined,
  });
  const contractForm = useForm<DriverContractFormValues>({
    resolver: zodResolver(driverContractFormSchema),
    defaultValues: driverContractToFormValues(contract ?? null),
  });
  const complianceForm = useForm<EditDriverComplianceFormValues>({
    resolver: zodResolver(editDriverComplianceFormSchema),
    defaultValues: toComplianceFormValues(compliance),
  });
  const contactForm = useForm<EditDriverContactFormValues>({
    resolver: zodResolver(
      editDriverContactFormSchema,
    ) as unknown as Resolver<EditDriverContactFormValues>,
    defaultValues: toContactFormValues(contact),
  });
  const fuelCardForm = useForm<EditDriverFuelCardFormValues>({
    resolver: zodResolver(editDriverFuelCardFormSchema),
    defaultValues: toFuelCardFormValues(fuelCard),
  });
  // Dispatch-visibility flags live on the DRIVER (BAC-300) but render inside
  // the Contract card, hence the separate form feeding the driver patch.
  const preferencesForm = useForm<EditDriverPreferencesFormValues>({
    resolver: zodResolver(editDriverPreferencesFormSchema),
    defaultValues: driver ? toPreferencesFormValues(driver) : undefined,
  });

  const saveMutation = useSaveDriverEditsMutation();
  const { reassign, dialog: reassignDialog } = useReassignConfirm();

  /** Re-seed every form from the freshest records (edit entry and cancel). */
  const resetForms = () => {
    if (driver) {
      personalForm.reset(toPersonalFormValues(driver));
      assignmentsForm.reset(toAssignmentsFormValues(driver));
      preferencesForm.reset(toPreferencesFormValues(driver));
    }
    // The driver binding is fixed either way — without a contract the card is
    // a create draft for THIS driver, so `isDirty` tracks only the terms.
    contractForm.reset({
      ...driverContractToFormValues(contract ?? null),
      driver_uuid: driver?.uuid ?? "",
    });
    complianceForm.reset(toComplianceFormValues(compliance));
    contactForm.reset(toContactFormValues(contact));
    fuelCardForm.reset(toFuelCardFormValues(fuelCard));
  };

  const startEditing = () => {
    resetForms();
    setIsEditing(true);
  };

  const cancelEditing = () => {
    resetForms();
    setIsEditing(false);
  };

  // Read here, during render, on purpose. react-hook-form's `formState` is a
  // proxy that tracks a flag only once a render has read it; read for the first
  // time inside `submitEdit`, `isDirty` answered `false` whatever had been
  // typed — so for a driver with no emergency contact (or no contract) a filled
  // card was taken for an untouched draft, nothing was sent, and edit mode
  // closed as if it had been saved.
  const contractDirty = contractForm.formState.isDirty;
  const contactDirty = contactForm.formState.isDirty;

  const submitEdit = async () => {
    if (!driver || saveMutation.isPending) return;

    // Without a contract the card is a create draft: an untouched draft is
    // skipped entirely (its schema requires a valid type/rate selection, which
    // an empty form can't pass), a touched one must validate fully. The
    // contact card works the same way (BAC-298).
    const contractInPlay = !isPool && (Boolean(contract) || contractDirty);
    const contactInPlay = Boolean(contact) || contactDirty;
    // A pool driver's compliance record can only be updated, never created
    // (the create route 404s for one) — an absent record is left alone.
    const complianceInPlay = !isPool || Boolean(compliance);
    const validations = await Promise.all([
      personalForm.trigger(),
      isPool ? true : assignmentsForm.trigger(),
      contractInPlay ? contractForm.trigger() : true,
      complianceInPlay ? complianceForm.trigger() : true,
      contactInPlay ? contactForm.trigger() : true,
      fuelCard ? fuelCardForm.trigger() : true,
    ]);
    if (validations.some((valid) => !valid)) return;

    // Creating a contact needs at least one identity field — the API rejects a
    // body with no name/email/phone (422), so say it before the request does.
    if (!contact && contactInPlay) {
      const values = contactForm.getValues();
      if (!values.first_name && !values.last_name && !values.email && !values.phone) {
        contactForm.setError("first_name", {
          message: "Enter at least a name, email or phone",
        });
        return;
      }
    }

    const driverPatch: DriverUpdate = {
      ...diffPersonalValues(driver, personalForm.getValues()),
      ...diffPreferencesValues(driver, preferencesForm.getValues()),
    };
    const { patch: assignmentsPatch, coDriver: coDriverChange } = diffAssignmentsValues(
      driver,
      assignmentsForm.getValues(),
    );
    Object.assign(driverPatch, assignmentsPatch);
    // Belt to the hidden cards' suspenders: whatever a form still held, a pool
    // driver's PATCH carries no term or pointer, and no pair / unpair goes out.
    const sendable = isPool ? stripEmploymentTerms(driverPatch) : driverPatch;
    const coDriver = isPool ? null : coDriverChange;

    const contractValues = contractForm.getValues();
    const contractChanged =
      contract &&
      JSON.stringify({ ...driverContractToFormValues(contract), driver_uuid: driver.uuid }) !==
        JSON.stringify(contractValues);

    const compliancePatch = complianceInPlay
      ? diffComplianceValues(compliance, complianceForm.getValues())
      : {};
    const contactPatch = contact ? diffContactValues(contact, contactForm.getValues()) : {};
    const fuelCardPatch = fuelCard ? diffFuelCardValues(fuelCard, fuelCardForm.getValues()) : {};

    // "No record" is only known once its query answered. While it is still
    // loading, failed, or is not asked at all (no read permission), an empty
    // card means "unknown", and a create sent on that guess would add a second
    // contract, contact or compliance record beside the one that exists.
    // The compliance read answers 404 for a driver that has no record yet.
    const complianceKnown = complianceQuery.isSuccess || isNotFoundError(complianceQuery.error);
    const unknownRecord = [
      !contract && contractInPlay && !contractQuery.isSuccess ? "contract" : null,
      !contact && contactInPlay && !contactQuery.isSuccess ? "emergency contact" : null,
      !compliance && !isEmptyPatch(compliancePatch) && !complianceKnown
        ? "compliance record"
        : null,
    ].filter(Boolean);
    if (unknownRecord.length) {
      showErrorToast(
        `The driver's ${unknownRecord.join(" and ")} could not be read, so it can't be saved. Reload the page and try again.`,
      );
      return;
    }

    const vars = {
      driverUuid: driver.uuid,
      driverPatch: isEmptyPatch(sendable) ? null : sendable,
      coDriver,
      contract: contractChanged
        ? {
            action: "update" as const,
            contractUuid: contract.uuid,
            patch: driverContractFormValuesToUpdate(contractValues),
          }
        : !contract && contractInPlay
          ? // New contracts start active — same rule as the standalone form.
            { action: "create" as const, data: driverContractFormValuesToCreate(contractValues) }
          : null,
      compliance: isEmptyPatch(compliancePatch)
        ? null
        : { complianceUuid: compliance?.uuid ?? null, patch: compliancePatch },
      contact: contact
        ? isEmptyPatch(contactPatch)
          ? null
          : { action: "update" as const, contactUuid: contact.uuid, patch: contactPatch }
        : contactInPlay
          ? {
              action: "create" as const,
              data: contactFormValuesToCreate(contactForm.getValues(), driver.uuid),
            }
          : null,
      fuelCard:
        fuelCard && !isEmptyPatch(fuelCardPatch)
          ? { cardUuid: fuelCard.uuid, patch: fuelCardPatch }
          : null,
      reassign: (send: (override: boolean) => Promise<unknown>) =>
        reassign(
          send,
          reassignTitle({
            truck: sendable.current_truck_uuid,
            trailer: sendable.current_trailer_uuid,
          }),
        ),
    };

    // Nothing changed anywhere — just leave edit mode, no requests.
    if (
      !vars.driverPatch &&
      !vars.coDriver &&
      !vars.contract &&
      !vars.compliance &&
      !vars.contact &&
      !vars.fuelCard
    ) {
      setIsEditing(false);
      return;
    }

    saveMutation.mutate(vars, {
      // A declined reassignment saved nothing — stay in edit mode to pick again.
      onSuccess: (saved) => {
        if (saved) setIsEditing(false);
      },
    });
  };

  return {
    isEditing,
    startEditing,
    cancelEditing,
    submitEdit,
    isSaving: saveMutation.isPending,
    reassignDialog,
    /** In the unassigned pool — the company-work cards show why instead of forms (see above). */
    isPool,
    /** The employer the unit pickers are scoped to; `null` in the pool. */
    companyUuid: driver?.company?.uuid ?? null,
    forms: {
      personal: personalForm,
      assignments: assignmentsForm,
      contract: contractForm,
      preferences: preferencesForm,
      compliance: complianceForm,
      contact: contactForm,
      fuelCard: fuelCardForm,
    },
    records: {
      contract: contract ?? null,
      fuelCard: fuelCard ?? null,
      contact: contact ?? null,
      compliance: compliance ?? null,
    },
  };
}

export type DriverEditMode = ReturnType<typeof useDriverEditMode>;
