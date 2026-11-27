import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  inspectionsCreateInspectionAuto,
  inspectionsCreateNewInspection,
  inspectionsDeleteExistingInspection,
  inspectionsUpdateExistingInspection,
} from "@/shared/api/generated/inspections/inspections";
import type {
  BodyInspectionsCreateInspectionAuto,
  InspectionCreate,
  InspectionLinkUpdate,
} from "@/shared/api/generated/models";

import { invalidateSafetyInspections } from "../api/invalidate-safety-board";
import { inspectionsKeys } from "../api/query-keys";

export const useCreateInspectionMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (payload: InspectionCreate) => inspectionsCreateNewInspection(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: inspectionsKeys.all(scopeKey) });
      invalidateSafetyInspections(queryClient, scopeKey);
    },
  });
};

/**
 * Create an inspection from an uploaded DOT report — the backend reads the
 * report number, the date, the level, the location and the whole violation
 * grid off it, and files the documents against the record. The driver and truck
 * are matched exactly or not at all (the wrong answer puts a CSA violation on
 * the wrong person's record), which is what the override fields settle.
 */
export const useCreateInspectionAutoMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (body: BodyInspectionsCreateInspectionAuto) =>
      inspectionsCreateInspectionAuto(body),
    // Settled, not success: a 409 "Already on file" may have attached the
    // files to the FMCSA-only row, which then reads "FMCSA and report".
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: inspectionsKeys.all(scopeKey) });
      invalidateSafetyInspections(queryClient, scopeKey);
    },
  });
};

export const useUpdateInspectionMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, payload }: { uuid: string; payload: InspectionLinkUpdate }) =>
      inspectionsUpdateExistingInspection(uuid, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: inspectionsKeys.all(scopeKey) });
      invalidateSafetyInspections(queryClient, scopeKey);
    },
  });
};

export const useDeleteInspectionMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => inspectionsDeleteExistingInspection(uuid),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: inspectionsKeys.all(scopeKey) });
      invalidateSafetyInspections(queryClient, scopeKey);
    },
  });
};
