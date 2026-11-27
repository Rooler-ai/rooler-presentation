"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  editVendorAddressFormSchema,
  editVendorBillingAddressFormSchema,
  editVendorBillingFormSchema,
  editVendorContactFormSchema,
  editVendorGeneralFormSchema,
} from "@/shared/schemas";
import { getErrorMessage } from "@/shared/lib/errors";
import { showErrorToast } from "@/shared/ui";
import type { VendorRead, VendorUpdate } from "@/shared/api/generated/models";

import { useUpdateVendorMutation } from "../../../hooks/use-vendor-mutations";

import {
  diffVendorAddressValues,
  diffVendorBillingAddressValues,
  diffVendorBillingValues,
  diffVendorContactValues,
  diffVendorGeneralValues,
  isEmptyPatch,
  toVendorAddressFormValues,
  toVendorBillingAddressFormValues,
  toVendorBillingFormValues,
  toVendorContactFormValues,
  toVendorGeneralFormValues,
} from "../../../lib/vendor-edit-forms";

/**
 * Edit-mode controller of the vendor detail page — the work order page's
 * pattern (`useWorkOrderEditMode`), same shape as `useBrokerEditMode`: one
 * form per card, seeded on entry, diffed against the record on Save into a
 * single `VendorUpdate` PATCH.
 */
export function useVendorEditMode(vendor: VendorRead | undefined) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const updateVendor = useUpdateVendorMutation();

  const generalForm = useForm({
    resolver: zodResolver(editVendorGeneralFormSchema),
    defaultValues: vendor ? toVendorGeneralFormValues(vendor) : undefined,
  });
  const contactForm = useForm({
    resolver: zodResolver(editVendorContactFormSchema),
    defaultValues: vendor ? toVendorContactFormValues(vendor) : undefined,
  });
  const addressForm = useForm({
    resolver: zodResolver(editVendorAddressFormSchema),
    defaultValues: vendor ? toVendorAddressFormValues(vendor) : undefined,
  });
  const billingAddressForm = useForm({
    resolver: zodResolver(editVendorBillingAddressFormSchema),
    defaultValues: vendor ? toVendorBillingAddressFormValues(vendor) : undefined,
  });
  const billingForm = useForm({
    resolver: zodResolver(editVendorBillingFormSchema),
    defaultValues: vendor ? toVendorBillingFormValues(vendor) : undefined,
  });

  /** Re-seed every form from the freshest record (edit entry and cancel). */
  const resetForms = () => {
    if (!vendor) return;
    generalForm.reset(toVendorGeneralFormValues(vendor));
    contactForm.reset(toVendorContactFormValues(vendor));
    addressForm.reset(toVendorAddressFormValues(vendor));
    billingAddressForm.reset(toVendorBillingAddressFormValues(vendor));
    billingForm.reset(toVendorBillingFormValues(vendor));
  };

  const startEditing = () => {
    resetForms();
    setIsEditing(true);
  };

  const cancelEditing = () => {
    resetForms();
    setIsEditing(false);
  };

  const submitEdit = async () => {
    if (!vendor || isSaving) return;

    const validations = await Promise.all([
      generalForm.trigger(),
      contactForm.trigger(),
      addressForm.trigger(),
      billingAddressForm.trigger(),
      billingForm.trigger(),
    ]);
    if (validations.some((valid) => !valid)) return;

    const patch: VendorUpdate = {
      ...diffVendorGeneralValues(vendor, generalForm.getValues()),
      ...diffVendorContactValues(vendor, contactForm.getValues()),
      ...diffVendorAddressValues(vendor, addressForm.getValues()),
      ...diffVendorBillingAddressValues(vendor, billingAddressForm.getValues()),
      ...diffVendorBillingValues(vendor, billingForm.getValues()),
    };

    if (isEmptyPatch(patch)) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await updateVendor.mutateAsync({ uuid: vendor.uuid, data: patch });
      setIsEditing(false);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  return {
    isEditing,
    startEditing,
    cancelEditing,
    submitEdit,
    isSaving,
    forms: {
      general: generalForm,
      contact: contactForm,
      address: addressForm,
      billingAddress: billingAddressForm,
      billing: billingForm,
    },
  };
}

export type VendorEditMode = ReturnType<typeof useVendorEditMode>;
