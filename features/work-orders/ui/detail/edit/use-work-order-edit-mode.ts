"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  editWorkOrderAssignmentFormSchema,
  editWorkOrderBillingFormSchema,
  editWorkOrderGeneralFormSchema,
  editWorkOrderLocationFormSchema,
} from "@/shared/schemas";
import { getErrorMessage } from "@/shared/lib/errors";
import { showErrorToast } from "@/shared/ui";

import { useUpdateWorkOrderMutation } from "../../../hooks/use-work-order-mutations";
import {
  diffWorkOrderAssignmentValues,
  diffWorkOrderBillingValues,
  diffWorkOrderGeneralValues,
  diffWorkOrderLocationValues,
  isEmptyPatch,
  toWorkOrderAssignmentFormValues,
  toWorkOrderBillingFormValues,
  toWorkOrderGeneralFormValues,
  toWorkOrderLocationFormValues,
} from "../../../lib/work-order-edit-forms";
import type { WorkOrderRead, WorkOrderUpdate } from "../../../model/types";

/**
 * Edit-mode controller of the work order detail page — the truck page's
 * pattern (`useTruckEditMode`): one form per card, seeded on entry, diffed
 * against the record on Save. Simpler than trucks' version: work orders have
 * one update endpoint, so every card's diff merges into a single PATCH.
 */
export function useWorkOrderEditMode(workOrder: WorkOrderRead | undefined) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const updateWorkOrder = useUpdateWorkOrderMutation();

  const locationForm = useForm({
    resolver: zodResolver(editWorkOrderLocationFormSchema),
    defaultValues: workOrder ? toWorkOrderLocationFormValues(workOrder) : undefined,
  });
  const assignmentForm = useForm({
    resolver: zodResolver(editWorkOrderAssignmentFormSchema),
    defaultValues: workOrder ? toWorkOrderAssignmentFormValues(workOrder) : undefined,
  });
  const billingForm = useForm({
    resolver: zodResolver(editWorkOrderBillingFormSchema),
    defaultValues: workOrder ? toWorkOrderBillingFormValues(workOrder) : undefined,
  });
  const generalForm = useForm({
    resolver: zodResolver(editWorkOrderGeneralFormSchema),
    defaultValues: workOrder ? toWorkOrderGeneralFormValues(workOrder) : undefined,
  });

  /** Re-seed every form from the freshest record (edit entry and cancel). */
  const resetForms = () => {
    if (!workOrder) return;
    locationForm.reset(toWorkOrderLocationFormValues(workOrder));
    assignmentForm.reset(toWorkOrderAssignmentFormValues(workOrder));
    billingForm.reset(toWorkOrderBillingFormValues(workOrder));
    generalForm.reset(toWorkOrderGeneralFormValues(workOrder));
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
    if (!workOrder || isSaving) return;

    const validations = await Promise.all([
      locationForm.trigger(),
      assignmentForm.trigger(),
      billingForm.trigger(),
      generalForm.trigger(),
    ]);
    if (validations.some((valid) => !valid)) return;

    const patch: WorkOrderUpdate = {
      ...diffWorkOrderLocationValues(workOrder, locationForm.getValues()),
      ...diffWorkOrderAssignmentValues(workOrder, assignmentForm.getValues()),
      ...diffWorkOrderBillingValues(workOrder, billingForm.getValues()),
      ...diffWorkOrderGeneralValues(workOrder, generalForm.getValues()),
    };

    if (isEmptyPatch(patch)) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await updateWorkOrder.mutateAsync({ uuid: workOrder.uuid, data: patch });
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
      location: locationForm,
      assignment: assignmentForm,
      billing: billingForm,
      general: generalForm,
    },
  };
}

export type WorkOrderEditMode = ReturnType<typeof useWorkOrderEditMode>;
