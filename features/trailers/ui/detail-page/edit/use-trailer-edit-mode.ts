"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { TrailerRead } from "@/shared/api/generated/models";
import { PERMISSIONS, canDo } from "@/shared/rbac";
import {
  editTrailerAssignmentFormSchema,
  editTrailerDetailsFormSchema,
  editTrailerSpecificationsFormSchema,
  type EditTrailerAssignmentFormValues,
  type EditTrailerDetailsFormValues,
  type EditTrailerSpecificationsFormValues,
} from "@/shared/schemas";
import { showApiErrorToast, showSuccessToast, useReassignConfirm } from "@/shared/ui";

import { trailersKeys } from "../../../api/query-keys";
import { isPoolAsset } from "@/shared/lib";
import {
  currentPrimaryDriverUuid,
  diffFleetManager,
  diffHomeSite,
  diffTrailerDetailsValues,
  diffTrailerSpecificationsValues,
  isEmptyPatch,
  toAssignmentFormValues,
  toTrailerDetailsFormValues,
  toTrailerSpecificationsFormValues,
} from "../../../lib/trailer-edit-forms";
import { saveTrailerEdits } from "./save-trailer-edits";

/**
 * Edit-mode controller of the trailer detail page — the truck page's pattern,
 * seeded on entry and diffed against the record on Save.
 *
 * Three forms: the scalars, the fleet manager and the specifications
 * (dimensions, weights, aerodynamics) ride one `PATCH /trailers/{uuid}`, the
 * primary driver the atomic
 * assign-/unassign-driver pair before it (BAC-320; the backend owns the
 * displacement rules, and re-assigning the current holder is a server-side
 * no-op, but the call is skipped on no change anyway).
 *
 * No Ownership card: unlike a truck, a trailer keeps `ownership` behind its own
 * endpoint rather than on the read model.
 *
 * A pool trailer (`company: null`) has no company for a driver to sit at: the
 * assign-/unassign-driver routes answer 409, so the seat is never written for
 * one and the Assignment card hides its driver field.
 */
export function useTrailerEditMode(trailer: TrailerRead | undefined) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const { reassign, dialog: reassignDialog } = useReassignConfirm();
  const isPool = isPoolAsset(trailer);

  const detailsForm = useForm<EditTrailerDetailsFormValues>({
    resolver: zodResolver(editTrailerDetailsFormSchema),
    defaultValues: trailer ? toTrailerDetailsFormValues(trailer) : undefined,
  });
  const assignmentForm = useForm<EditTrailerAssignmentFormValues>({
    resolver: zodResolver(editTrailerAssignmentFormSchema),
    defaultValues: trailer ? toAssignmentFormValues(trailer) : undefined,
  });
  const specificationsForm = useForm<EditTrailerSpecificationsFormValues>({
    resolver: zodResolver(editTrailerSpecificationsFormSchema),
    defaultValues: trailer ? toTrailerSpecificationsFormValues(trailer) : undefined,
  });

  /** Re-seed every form from the freshest record (edit entry and cancel). */
  const resetForms = () => {
    if (!trailer) return;
    detailsForm.reset(toTrailerDetailsFormValues(trailer));
    assignmentForm.reset(toAssignmentFormValues(trailer));
    specificationsForm.reset(toTrailerSpecificationsFormValues(trailer));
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
    if (!trailer || isSaving) return;
    if (!canDo(PERMISSIONS.TRAILER_UPDATE)) return;

    const validations = await Promise.all([
      detailsForm.trigger(),
      assignmentForm.trigger(),
      specificationsForm.trigger(),
    ]);
    if (validations.some((valid) => !valid)) return;

    const patch = diffTrailerDetailsValues(trailer, detailsForm.getValues());
    Object.assign(patch, diffTrailerSpecificationsValues(trailer, specificationsForm.getValues()));

    const assignmentValues = assignmentForm.getValues();

    // Rides the same PATCH as the scalars — see `diffFleetManager` for why an
    // untouched field must stay off it entirely.
    Object.assign(patch, diffFleetManager(trailer, assignmentValues));
    // Pool trailers can't have one (422) — the field is disabled there.
    if (!isPool) Object.assign(patch, diffHomeSite(trailer, assignmentValues));

    const previousPrimary = currentPrimaryDriverUuid(trailer);
    const nextPrimary = assignmentValues.primary_driver_uuid;
    const driverChanged = !isPool && nextPrimary !== previousPrimary;

    if (isEmptyPatch(patch) && !driverChanged) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveTrailerEdits({
        trailerUuid: trailer.uuid,
        patch,
        driver: driverChanged ? { previous: previousPrimary, next: nextPrimary } : null,
        reassign,
      });
      // The operator kept the current holder: nothing was saved, the edit stays open.
      if (!saved) return;
      await queryClient.invalidateQueries({ queryKey: trailersKeys.all(scopeKey) });
      setIsEditing(false);
      showSuccessToast("Trailer updated.");
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not save the trailer.");
      // The driver change is its own request and may already be saved: show
      // what the server holds, so a second Save does not repeat it from a
      // stale copy.
      void queryClient.invalidateQueries({ queryKey: trailersKeys.all(scopeKey) });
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
    companyUuid: trailer?.company?.uuid ?? null,
    forms: {
      details: detailsForm,
      assignment: assignmentForm,
      specifications: specificationsForm,
    },
  };
}

export type TrailerEditMode = ReturnType<typeof useTrailerEditMode>;
