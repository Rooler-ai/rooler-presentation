"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { TruckRead, TruckUpdate } from "@/shared/api/generated/models";
import { PERMISSIONS, canDo } from "@/shared/rbac";
import {
  editTruckAssignmentFormSchema,
  editTruckDetailsFormSchema,
  editTruckOwnershipFormSchema,
  editTruckSpecificationsFormSchema,
  type EditTruckAssignmentFormValues,
  type EditTruckDetailsFormValues,
  type EditTruckOwnershipFormValues,
  type EditTruckSpecificationsFormValues,
} from "@/shared/schemas";
import { showApiErrorToast, showSuccessToast, useReassignConfirm } from "@/shared/ui";

import { trucksKeys } from "../../../api/query-keys";
import { isPoolAsset } from "@/shared/lib";
import {
  currentPrimaryDriverUuid,
  diffHomeSite,
  diffOwnershipValues,
  diffSpecificationsValues,
  diffTruckDetailsValues,
  isEmptyPatch,
  toAssignmentFormValues,
  toOwnershipFormValues,
  toSpecificationsFormValues,
  toTruckDetailsFormValues,
} from "../../../lib/truck-edit-forms";
import { saveTruckEdits } from "./save-truck-edits";

/**
 * Edit-mode controller of the truck detail page — the driver page's pattern:
 * one form per card, seeded on entry, diffed against the records on Save.
 * Scalars + fleet manager + the `ownership` upsert block ride ONE truck PATCH;
 * the primary driver rides the atomic assign-/unassign-driver endpoints
 * BEFORE it (backend owns the displacement rules; re-assigning the current
 * holder is a server-side no-op, but we skip the call on no change anyway).
 *
 * A pool truck (`company: null`) has no company for a driver to sit at: the
 * assign-/unassign-driver routes answer 409, so the seat is never written for
 * one and the Assignment card hides its driver field. Scalars and ownership
 * stay editable — PATCH is allowed in the pool.
 */
export function useTruckEditMode(truck: TruckRead | undefined) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const { reassign, dialog: reassignDialog } = useReassignConfirm();
  const isPool = isPoolAsset(truck);

  const detailsForm = useForm<EditTruckDetailsFormValues>({
    resolver: zodResolver(editTruckDetailsFormSchema),
    defaultValues: truck ? toTruckDetailsFormValues(truck) : undefined,
  });
  const ownershipForm = useForm<EditTruckOwnershipFormValues>({
    resolver: zodResolver(editTruckOwnershipFormSchema),
    defaultValues: truck ? toOwnershipFormValues(truck) : undefined,
  });
  const assignmentForm = useForm<EditTruckAssignmentFormValues>({
    resolver: zodResolver(editTruckAssignmentFormSchema),
    defaultValues: truck ? toAssignmentFormValues(truck) : undefined,
  });
  const specificationsForm = useForm<EditTruckSpecificationsFormValues>({
    resolver: zodResolver(editTruckSpecificationsFormSchema),
    defaultValues: truck ? toSpecificationsFormValues(truck) : undefined,
  });

  /** Re-seed every form from the freshest record (edit entry and cancel). */
  const resetForms = () => {
    if (!truck) return;
    detailsForm.reset(toTruckDetailsFormValues(truck));
    ownershipForm.reset(toOwnershipFormValues(truck));
    assignmentForm.reset(toAssignmentFormValues(truck));
    specificationsForm.reset(toSpecificationsFormValues(truck));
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
    if (!truck || isSaving) return;
    if (!canDo(PERMISSIONS.TRUCK_UPDATE)) return;

    const validations = await Promise.all([
      detailsForm.trigger(),
      ownershipForm.trigger(),
      assignmentForm.trigger(),
      specificationsForm.trigger(),
    ]);
    if (validations.some((valid) => !valid)) return;

    const patch: TruckUpdate = diffTruckDetailsValues(truck, detailsForm.getValues());
    Object.assign(patch, diffSpecificationsValues(truck, specificationsForm.getValues()));

    const ownershipPatch = diffOwnershipValues(truck, ownershipForm.getValues());
    if (!isEmptyPatch(ownershipPatch)) {
      // Upsert: creating the record needs a type — say it before the 422 does.
      if (!truck.ownership && !ownershipPatch.ownership_type) {
        ownershipForm.setError("ownership_type", {
          message: "Pick an ownership type to create the record",
        });
        return;
      }
      patch.ownership = ownershipPatch;
    }

    const assignmentValues = assignmentForm.getValues();
    if (
      assignmentValues.fleet_manager_uuid !== (truck.fleet_manager?.uuid ?? "") &&
      assignmentValues.fleet_manager_uuid !== ""
    ) {
      patch.fleet_manager_uuid = assignmentValues.fleet_manager_uuid;
    } else if (assignmentValues.fleet_manager_uuid === "" && truck.fleet_manager) {
      patch.fleet_manager_uuid = null;
    }
    // Pool trucks can't have one (422) — the field is disabled there.
    if (!isPool) Object.assign(patch, diffHomeSite(truck, assignmentValues));

    const previousPrimary = currentPrimaryDriverUuid(truck);
    const nextPrimary = assignmentValues.primary_driver_uuid;
    const driverChanged = !isPool && nextPrimary !== previousPrimary;

    if (isEmptyPatch(patch) && !driverChanged) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveTruckEdits({
        truckUuid: truck.uuid,
        patch,
        driver: driverChanged ? { previous: previousPrimary, next: nextPrimary } : null,
        reassign,
      });
      // The operator kept the current holder: nothing was saved, the edit stays open.
      if (!saved) return;
      await queryClient.invalidateQueries({ queryKey: trucksKeys.all(scopeKey) });
      setIsEditing(false);
      showSuccessToast("Truck updated.");
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not save the truck.");
      // The driver change is its own request and may already be saved: show
      // what the server holds, so a second Save does not repeat it from a
      // stale copy.
      void queryClient.invalidateQueries({ queryKey: trucksKeys.all(scopeKey) });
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
    reassignDialog,
    /** In the unassigned pool — the driver seat is not offered (see above). */
    isPool,
    /** The company the driver picker is scoped to (a driver must be employed there); `null` in the pool. */
    companyUuid: truck?.company?.uuid ?? null,
    forms: {
      details: detailsForm,
      ownership: ownershipForm,
      assignment: assignmentForm,
      specifications: specificationsForm,
    },
  };
}

export type TruckEditMode = ReturnType<typeof useTruckEditMode>;
