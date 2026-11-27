import { useCallback } from "react";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import type {
  ComplianceItemRead,
  ComplianceSettingsRead,
  ComplianceSettingsUpdate,
} from "@/shared/api/generated/models";
import {
  safetyComplianceRunComplianceAction,
  safetyComplianceUpdateComplianceItem,
  safetyComplianceUpdateComplianceSettings,
} from "@/shared/api/generated/safety-compliance/safety-compliance";
import { systemJobsRunSystemJobNow } from "@/shared/api/generated/system-jobs/system-jobs";
import { notesFeatureApi } from "@/shared/lib/notes";
import { showSuccessToast } from "@/shared/ui";

import { complianceKeys } from "../api/compliance-keys";
import { applyNextItemToPages } from "../lib/board";
import type { ComplianceActionRequest } from "../lib/action-request";
import type { ComplianceGroup, ComplianceScope } from "../model/board";

import type { ComplianceColumnPages } from "./use-compliance-queries";
import { type QueryScope } from "@/shared/api/create-query-keys";
import { useScopeKey } from "@/shared/tenancy";

/** The system job behind "Run now" (handoff 05). */
const COMPLIANCE_SCAN_JOB = "compliance_scan";

const COMPLIANCE_NOTE_OWNER_TYPE = "compliance_items";

/** Every write refetches the board (items, checks, history) and the tab badges. */
const useInvalidateCompliance = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: complianceKeys.area(scopeKey) }),
        queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) }),
      ]),
    [queryClient, scopeKey],
  );
};

/**
 * Puts the item the server returned into every cached column list right away
 * (each by its own scope and column), so the card changes before the refetch
 * lands.
 */
const patchLists = (
  queryClient: QueryClient,
  scopeKey: QueryScope,
  actedUuid: string,
  next: ComplianceItemRead,
) => {
  const cached = queryClient.getQueriesData<ComplianceColumnPages>({
    queryKey: complianceKeys.lists(scopeKey),
  });
  for (const [key, data] of cached) {
    if (!data?.pages) continue;
    const params = key[key.length - 1] as
      { scope?: ComplianceScope; group?: ComplianceGroup } | undefined;
    queryClient.setQueryData<ComplianceColumnPages>(
      key,
      applyNextItemToPages(data, actedUuid, next, params?.scope ?? "all", params?.group),
    );
  } // The item dialog shows the item the server returned straight away.
  queryClient.setQueryData<ComplianceItemRead>(complianceKeys.item(scopeKey, next.uuid), next);
};

export interface RunComplianceActionVariables {
  itemUuid: string;
  actionKey: string;
  request: ComplianceActionRequest;
}

/**
 * Runs one of an item's own actions. The result's `item` is what the board
 * shows next (patched into the lists, then handed to `onNextItem`), its
 * `message` the toast. Both happen here rather than in `mutate` callbacks:
 * the patch can unmount the card that ran the action (the item moved group or
 * resolved), and a `mutate` callback dies with its component. A failure (409
 * already resolved, 422 sentence, 502 text not sent) still refetches, so a
 * card that went stale elsewhere settles; the caller decides how the server's
 * sentence is shown.
 */
export const useRunComplianceAction = (onNextItem?: (next: ComplianceItemRead) => void) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateCompliance();
  return useMutation({
    mutationFn: ({ itemUuid, actionKey, request }: RunComplianceActionVariables) =>
      request.type === "multipart"
        ? safetyComplianceRunComplianceAction(
            itemUuid,
            actionKey,
            // The generated body type has no FormData arm; the request is multipart.
            request.body as never,
            { headers: { "Content-Type": "multipart/form-data" } },
          )
        : safetyComplianceRunComplianceAction(itemUuid, actionKey, request.body),
    onSuccess: (result, { itemUuid }) => {
      patchLists(queryClient, scopeKey, itemUuid, result.item);
      showSuccessToast(result.message);
      onNextItem?.(result.item);
    },
    // Not awaited: the caller's onError / onSuccess must not wait on the refetch
    // (a 409 refetch can unmount the card before its error is shown).
    onSettled: () => {
      void invalidate();
    },
  });
};

/** Hands an item to another team member; reminders follow the owner. */
export const useChangeComplianceOwner = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateCompliance();
  return useMutation({
    mutationFn: ({ itemUuid, ownerUuid }: { itemUuid: string; ownerUuid: string }) =>
      safetyComplianceUpdateComplianceItem(itemUuid, { owner_user_uuid: ownerUuid }),
    onSuccess: (item) => patchLists(queryClient, scopeKey, item.uuid, item),
    // Not awaited: the caller's onError / onSuccess must not wait on the refetch
    // (a 409 refetch can unmount the card before its error is shown).
    onSettled: () => {
      void invalidate();
    },
  });
};

/**
 * A team comment on an item — the shared notes API with the
 * `compliance_items` owner. Not the shared notes hooks: they refetch the
 * notes list, while the comment shows in the item's history.
 */
export const useAddComplianceComment = () => {
  const invalidate = useInvalidateCompliance();
  return useMutation({
    mutationFn: ({ itemUuid, content }: { itemUuid: string; content: string }) =>
      notesFeatureApi.create({
        owner_type: COMPLIANCE_NOTE_OWNER_TYPE,
        owner_uuid: itemUuid,
        content,
      }),
    onSuccess: () => {
      void invalidate();
    },
  });
};

/** `PUT /compliance/settings` — partial: only the changed fields go. */
export const useUpdateComplianceSettings = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateCompliance();
  return useMutation({
    mutationFn: (body: ComplianceSettingsUpdate) => safetyComplianceUpdateComplianceSettings(body),
    onSuccess: (settings) => {
      queryClient.setQueryData<ComplianceSettingsRead>(complianceKeys.settings(scopeKey), settings);
      void invalidate();
    },
  });
};

/** "Run now": starts the compliance scan (409 while one is already running). */
export const useRunComplianceScan = () => {
  const invalidate = useInvalidateCompliance();
  return useMutation({
    mutationFn: () => systemJobsRunSystemJobNow(COMPLIANCE_SCAN_JOB),
    onSuccess: () => {
      void invalidate();
    },
  });
};
