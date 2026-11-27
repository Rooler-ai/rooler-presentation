"use client";

import { useCallback, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { showErrorToast, showSuccessToast } from "@/shared/ui";

import { useUpdateMaintenanceMutation } from "../../../hooks/use-maintenance-mutations";
import {
  diffMaintenanceEditValues,
  isEmptyMaintenancePatch,
  toMaintenanceEditFormValues,
} from "../../../lib/maintenance-edit-forms";
import {
  maintenanceEditFormSchema,
  type MaintenanceEditFormValues,
} from "../../../model/maintenance-form-schema";
import type { MaintenanceRead } from "../../../model/types";

/**
 * Edit-mode controller of the maintenance detail page — the fleet-task canon:
 * the page is read-only until Edit is pressed, the draft lives in ONE form, and
 * Save PATCHes only what changed. Nothing is written while the user is typing.
 *
 * Task lines and service records stay live in both modes: they are child records
 * with their own endpoints, so nothing about them rides on this Save.
 */
export function useMaintenanceEditMode(maintenance: MaintenanceRead) {
  const [isEditing, setIsEditing] = useState(false);
  const updateMutation = useUpdateMaintenanceMutation();

  const form = useForm<MaintenanceEditFormValues>({
    resolver: zodResolver(maintenanceEditFormSchema) as Resolver<MaintenanceEditFormValues>,
    defaultValues: toMaintenanceEditFormValues(maintenance),
  });

  const startEditing = useCallback(() => {
    // Re-seed on every entry: the record may have been refetched (a service
    // record rolls the schedule forward) since the form last held anything.
    form.reset(toMaintenanceEditFormValues(maintenance));
    setIsEditing(true);
  }, [form, maintenance]);

  const cancelEditing = useCallback(() => {
    form.reset(toMaintenanceEditFormValues(maintenance));
    setIsEditing(false);
  }, [form, maintenance]);

  const submitEdit = form.handleSubmit(async (values) => {
    const patch = diffMaintenanceEditValues(maintenance, values);
    // Nothing moved — leaving edit mode IS the whole outcome.
    if (isEmptyMaintenancePatch(patch)) {
      setIsEditing(false);
      return;
    }
    try {
      await updateMutation.mutateAsync({ uuid: maintenance.uuid, data: patch });
      showSuccessToast("Maintenance updated");
      setIsEditing(false);
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Failed to save the maintenance"));
    }
  });

  return {
    form,
    isEditing,
    isSaving: updateMutation.isPending,
    startEditing,
    cancelEditing,
    submitEdit,
  };
}

export type MaintenanceEditMode = ReturnType<typeof useMaintenanceEditMode>;
