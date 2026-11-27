"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { sopAckApi, sopKeys, useApplySopDetail } from "@/entities/sop";
import type { AcknowledgeBody, InPersonAck } from "@/shared/api/generated/models";
import type { QueryScope } from "@/shared/api/create-query-keys";
import { useScopeKey } from "@/shared/tenancy";

import { uploadSopFile, type SopFileOwner } from "./sop-file-upload";

/**
 * The owner's roster of one SOP. Under `sopKeys.detail`, so a write that
 * answers the SOP (PATCH, acknowledge, in-person) refreshes it through
 * `useApplySopDetail`.
 */
const sopRosterKey = (scopeKey: QueryScope, sopUuid: string) =>
  [...sopKeys.detail(scopeKey, sopUuid), "acknowledgments"] as const;

/** `GET /core/sops/{uuid}/acknowledgments` — editors only (the backend answers 403 otherwise). */
export function useSopRosterQuery(sopUuid: string, enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: sopRosterKey(scopeKey, sopUuid),
    queryFn: () => sopAckApi.roster(sopUuid),
    enabled: Boolean(scopeKey) && Boolean(sopUuid) && enabled,
  });
}

/**
 * `POST /core/sops/{uuid}/acknowledge` — the reader's own acknowledgment.
 * The answer is the SOP, put in the page's cache. The caller routes a
 * 409 / 422 (`sopAckErrorTarget`).
 */
export function useAcknowledgeSopMutation() {
  const apply = useApplySopDetail();
  return useMutation({
    mutationKey: ["sop", "acknowledge"],
    mutationFn: ({ sopUuid, body }: { sopUuid: string; body: AcknowledgeBody }) =>
      sopAckApi.acknowledge(sopUuid, body),
    onSuccess: apply,
  });
}

/** `POST …/acknowledgments/remind` → `{owed, reminded}`; the roster is read again for `last_reminded_at`. */
export function useRemindSopMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["sop", "remind"],
    mutationFn: (sopUuid: string) => sopAckApi.remind(sopUuid),
    onSuccess: (_result, sopUuid) =>
      queryClient.invalidateQueries({ queryKey: sopRosterKey(scopeKey, sopUuid) }),
  });
}

/** The folder a signed paper copy's scan is kept in, on its owner. */
const SCAN_FOLDER_NAME = "SOP acknowledgments";

/** Where a scan is stored: a driver's own files, or (a staff member, who is no file owner) a company's. */
export type SopScanOwner = SopFileOwner;

/**
 * "Record a signed paper copy": the scan goes up first, then
 * `POST …/acknowledgments/in-person` with its `file_uuid`. The answer is the
 * SOP — its roster and counts refresh with it.
 */
export function useRecordPaperAckMutation() {
  const apply = useApplySopDetail();
  return useMutation({
    mutationKey: ["sop", "in-person"],
    mutationFn: async ({
      sopUuid,
      person,
      scanOwner,
      file,
    }: {
      sopUuid: string;
      person: Pick<InPersonAck, "driver_uuid" | "user_uuid">;
      scanOwner: SopScanOwner;
      file: File;
    }) => {
      const fileUuid = await uploadSopFile(scanOwner, SCAN_FOLDER_NAME, file);
      return sopAckApi.inPerson(sopUuid, { ...person, file_uuid: fileUuid });
    },
    onSuccess: apply,
  });
}
