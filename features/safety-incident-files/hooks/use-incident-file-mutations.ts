import { useCallback } from "react";
import type { AxiosRequestConfig, AxiosResponseHeaders, AxiosResponseTransformer } from "axios";
import { hashKey, useMutation, useQueryClient } from "@tanstack/react-query";

import { downloadSafetyBlob, safetyKeys } from "@/entities/safety";
import {
  claimsAddClaimRecoveryItem,
  claimsAddIncidentFileParty,
  claimsAddIncidentFileRecord,
  claimsAddIncidentMatter,
  claimsDeleteIncidentFileParty,
  claimsDownloadIncidentFile,
  claimsEditIncidentFileParty,
  claimsReleaseIncidentFileHold,
  claimsRequestIncidentFileRecord,
  claimsStartIncidentFileHold,
  claimsUpdateExistingClaim,
} from "@/shared/api/generated/claims/claims";
import type {
  AppSafetyIncidentFilesSchemasIncidentFilesPartyCreate as PartyCreate,
  AppSafetyIncidentFilesSchemasIncidentFilesPartyUpdate as PartyUpdate,
  BodyClaimsAddIncidentFileRecord,
  ClaimDetailRead,
  ClaimUpdateCoverageKind,
  HoldRelease,
  HoldStart,
  MatterCreate,
  RecordRequest,
  RecoveryItemCreate,
} from "@/shared/api/generated/models";

import { incidentFileKeys, incidentFileWriteKeys } from "../api/incident-file-keys";
import { readPackageHeaderCounts } from "../lib/incident-file-display";
import { useScopeKey } from "@/shared/tenancy";

/** Refetch everything a file write moves (realtime is off on the backend for now). */
const useInvalidateIncidentFile = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useCallback(
    () =>
      Promise.all(
        incidentFileWriteKeys(scopeKey).map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
    [scopeKey, queryClient],
  );
};

/**
 * "Add the matter" → `MatterCreatedRead`. Errors are shown inline by the panel.
 * Besides the file, a matter moves the crash page (its `claims[]` tiles and
 * activity, under `crashes`) and, for a preventability review, the crash's
 * dispute panel (under `disputes`).
 */
export const useAddMatterMutation = (fileUuid: string) => {
  const invalidate = useInvalidateIncidentFile();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (body: MatterCreate) => claimsAddIncidentMatter(fileUuid, body),
    onSuccess: () =>
      Promise.all([
        invalidate(),
        queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "crashes") }),
        queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "disputes") }),
      ]),
  });
};

/** "Upload it" / "Add a record" — multipart `type`, `file`, optional `title` → `{record, toast}`. */
export const useAddRecordMutation = (fileUuid: string) => {
  const invalidate = useInvalidateIncidentFile();
  return useMutation({
    mutationFn: (body: BodyClaimsAddIncidentFileRecord) =>
      claimsAddIncidentFileRecord(fileUuid, body),
    onSuccess: () => invalidate(),
  });
};

/** "Note as requested" — a record asked for, not received yet. */
export const useRequestRecordMutation = (fileUuid: string) => {
  const invalidate = useInvalidateIncidentFile();
  return useMutation({
    mutationFn: (body: RecordRequest) => claimsRequestIncidentFileRecord(fileUuid, body),
    onSuccess: () => invalidate(),
  });
};

export const useAddPartyMutation = (fileUuid: string) => {
  const invalidate = useInvalidateIncidentFile();
  return useMutation({
    mutationFn: (body: PartyCreate) => claimsAddIncidentFileParty(fileUuid, body),
    onSuccess: () => invalidate(),
  });
};

export const useEditPartyMutation = (fileUuid: string) => {
  const invalidate = useInvalidateIncidentFile();
  return useMutation({
    mutationFn: ({ partyUuid, body }: { partyUuid: string; body: PartyUpdate }) =>
      claimsEditIncidentFileParty(fileUuid, partyUuid, body),
    onSuccess: () => invalidate(),
  });
};

/** 409 while the hold is on — the caller tells it apart with `isLegalHoldConflict`. */
export const useDeletePartyMutation = (fileUuid: string) => {
  const invalidate = useInvalidateIncidentFile();
  return useMutation({
    mutationFn: (partyUuid: string) => claimsDeleteIncidentFileParty(fileUuid, partyUuid),
    onSuccess: () => invalidate(),
  });
};

export const useStartHoldMutation = (fileUuid: string) => {
  const invalidate = useInvalidateIncidentFile();
  return useMutation({
    mutationFn: (body: HoldStart) => claimsStartIncidentFileHold(fileUuid, body),
    onSuccess: () => invalidate(),
  });
};

export const useReleaseHoldMutation = (fileUuid: string) => {
  const invalidate = useInvalidateIncidentFile();
  return useMutation({
    mutationFn: (body: HoldRelease) => claimsReleaseIncidentFileHold(fileUuid, body),
    onSuccess: () => invalidate(),
  });
};

/**
 * "Add to the demand": a loss-of-use item on a matter's claim → `ClaimDetailRead`.
 * The returned detail goes straight into the claim page's key; the file (amount,
 * `loss_of_use` check, recovery demand line), the Claims area and the summary are
 * refetched — the file's totals are the server's, never added up here.
 */
export const useAddLossOfUseMutation = (claimUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    /** The body from `lossOfUseBody` — the unit, the dates, the days (optional) and the rate. */
    mutationFn: (body: RecoveryItemCreate) =>
      claimsAddClaimRecoveryItem(claimUuid, { ...body, kind: "loss_of_use" }),
    onSuccess: (detail: ClaimDetailRead) => {
      const detailKey = incidentFileKeys.claim(scopeKey, claimUuid);
      const detailHash = hashKey(detailKey);
      queryClient.setQueryData(detailKey, detail);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "incident_files") }),
        queryClient.invalidateQueries({
          queryKey: safetyKeys.area(scopeKey, "claims"),
          // The detail the write just returned is already current.
          predicate: (query) => query.queryHash !== detailHash,
        }),
        queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) }),
      ]);
    },
  });
};

/**
 * The driver's-share prompt "Say whether this physical damage claim is for the
 * truck or the trailer" — `PATCH /safety/claims/{uuid}` `{coverage_kind}`
 * (handoff 12 §6). No existing claim-patch mutation fits (none is exported
 * outside `features/safety-claim-detail`, which another agent owns right
 * now), so this is a small local one; it invalidates the same keys as every
 * other file write, which reaches the driver-share query too.
 */
export const useSetClaimCoverageMutation = () => {
  const invalidate = useInvalidateIncidentFile();
  return useMutation({
    mutationFn: ({
      claimUuid,
      coverageKind,
    }: {
      claimUuid: string;
      coverageKind: ClaimUpdateCoverageKind;
    }) => claimsUpdateExistingClaim(claimUuid, { coverage_kind: coverageKind }),
    onSuccess: () => invalidate(),
  });
};

/**
 * "Download the file": the ZIP, saved under its `Content-Disposition` name,
 * with `X-Records-Packed`, `X-Records-Skipped` and `X-Medical-Withheld` read
 * back for the toast. The skipped / withheld counts are caught by chaining a
 * transform after the shared download's own (which captures the rest).
 */
export const useDownloadFileMutation = (fileUuid: string, fallbackName: string) =>
  useMutation({
    mutationFn: async () => {
      let headers: unknown = null;
      const result = await downloadSafetyBlob(
        (options) =>
          claimsDownloadIncidentFile(fileUuid, {
            ...options,
            transformResponse: [
              ...toTransformList(options.transformResponse),
              (data: unknown, responseHeaders: AxiosResponseHeaders) => {
                headers = responseHeaders;
                return data;
              },
            ],
          }),
        fallbackName,
      );
      return { ...result, ...readPackageHeaderCounts(headers) };
    },
  });

const toTransformList = (
  transform: AxiosRequestConfig["transformResponse"],
): AxiosResponseTransformer[] =>
  transform ? (Array.isArray(transform) ? transform : [transform]) : [];
