"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  editBrokerAddressFormSchema,
  editBrokerContactFormSchema,
  editBrokerGeneralFormSchema,
} from "@/shared/schemas";
import { showApiErrorToast } from "@/shared/ui";
import { setDuplicateBrokerError, useUpdateBrokerMutation } from "@/entities/broker";
import type { BrokerRead, BrokerUpdate } from "@/shared/api/generated/models";

import {
  diffBrokerAddressValues,
  diffBrokerContactValues,
  diffBrokerGeneralValues,
  isEmptyPatch,
  toBrokerAddressFormValues,
  toBrokerContactFormValues,
  toBrokerGeneralFormValues,
} from "../../../lib/broker-edit-forms";

/**
 * Edit-mode controller of the broker detail page — the work order page's
 * pattern (`useWorkOrderEditMode`): one form per card, seeded on entry,
 * diffed against the record on Save into a single `BrokerUpdate` PATCH.
 * `tags` is excluded on purpose — `TagControl` self-manages via its own
 * mutation and only ever appears in the view-mode General card.
 */
export function useBrokerEditMode(broker: BrokerRead | undefined) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const updateBroker = useUpdateBrokerMutation();

  const generalForm = useForm({
    resolver: zodResolver(editBrokerGeneralFormSchema),
    defaultValues: broker ? toBrokerGeneralFormValues(broker) : undefined,
  });
  const contactForm = useForm({
    resolver: zodResolver(editBrokerContactFormSchema),
    defaultValues: broker ? toBrokerContactFormValues(broker) : undefined,
  });
  const addressForm = useForm({
    resolver: zodResolver(editBrokerAddressFormSchema),
    defaultValues: broker ? toBrokerAddressFormValues(broker) : undefined,
  });

  /** Re-seed every form from the freshest record (edit entry and cancel). */
  const resetForms = () => {
    if (!broker) return;
    generalForm.reset(toBrokerGeneralFormValues(broker));
    contactForm.reset(toBrokerContactFormValues(broker));
    addressForm.reset(toBrokerAddressFormValues(broker));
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
    if (!broker || isSaving) return;

    const validations = await Promise.all([
      generalForm.trigger(),
      contactForm.trigger(),
      addressForm.trigger(),
    ]);
    if (validations.some((valid) => !valid)) return;

    const patch: BrokerUpdate = {
      ...diffBrokerGeneralValues(broker, generalForm.getValues()),
      ...diffBrokerContactValues(broker, contactForm.getValues()),
      ...diffBrokerAddressValues(broker, addressForm.getValues()),
    };

    if (isEmptyPatch(patch)) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await updateBroker.mutateAsync({ uuid: broker.uuid, data: patch });
      setIsEditing(false);
    } catch (error: unknown) {
      // A duplicate name / MC number (409) is marked on the General card's
      // field and the draft stays open; anything else is toasted.
      if (!setDuplicateBrokerError(error, generalForm.setError)) {
        showApiErrorToast(error, "Could not update the broker.");
      }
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
    },
  };
}

export type BrokerEditMode = ReturnType<typeof useBrokerEditMode>;
