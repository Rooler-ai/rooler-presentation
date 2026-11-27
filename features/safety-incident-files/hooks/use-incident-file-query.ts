import { useQuery } from "@tanstack/react-query";

import {
  claimsClaimWorkflowTemplates,
  claimsGetClaim,
  claimsGetCrashFile,
  claimsGetIncidentFile,
} from "@/shared/api/generated/claims/claims";
import { safetyPayDecisionsIncidentDriverShare } from "@/shared/api/generated/safety-pay-decisions/safety-pay-decisions";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { incidentFileKeys } from "../api/incident-file-keys";
import { useScopeKey } from "@/shared/tenancy";

/** Which file to load: by its own uuid, or the crash's (opened on first read for an FMCSA import). */
export type IncidentFileSource = { fileUuid: string } | { crashUuid: string };

/**
 * `GET /incident-files/{uuid}` (claim:read) or `GET /crashes/{uuid}/file`
 * (claim:read or inspection:read) — the same `IncidentFileRead`.
 */
export const useIncidentFileQuery = (source: IncidentFileSource) => {
  const scopeKey = useScopeKey();
  const canReadClaims = useCan(PERMISSIONS.CLAIM_READ);
  const canReadInspections = useCan(PERMISSIONS.INSPECTION_READ);

  const byCrash = "crashUuid" in source;
  const canRead = byCrash ? canReadClaims || canReadInspections : canReadClaims;

  return useQuery({
    queryKey: byCrash
      ? incidentFileKeys.byCrash(scopeKey, source.crashUuid)
      : incidentFileKeys.byUuid(scopeKey, source.fileUuid),
    queryFn: () =>
      byCrash ? claimsGetCrashFile(source.crashUuid) : claimsGetIncidentFile(source.fileUuid),
    enabled: Boolean(scopeKey) && canRead,
  });
};

/** The "Add a matter" kinds, with availability decided for this file. Loaded when the panel opens. */
export const useWorkflowTemplatesQuery = (fileUuid: string, enabled: boolean) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);

  return useQuery({
    queryKey: incidentFileKeys.templates(scopeKey, fileUuid),
    queryFn: () => claimsClaimWorkflowTemplates({ incident_file_uuid: fileUuid }),
    enabled: Boolean(scopeKey) && canRead && enabled,
  });
};

/** A claim matter's detail (`ClaimDetailRead`), loaded when its loss-of-use box mounts. */
export const useMatterClaimQuery = (claimUuid: string) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);

  return useQuery({
    queryKey: incidentFileKeys.claim(scopeKey, claimUuid),
    queryFn: ({ signal }) => claimsGetClaim(claimUuid, { signal }),
    enabled: Boolean(scopeKey && claimUuid) && canRead,
  });
};

/**
 * The driver's share of this file's cost, per coverage (handoff 12 §6).
 * `pay_decision:read`; the caller passes that permission in as `enabled` so
 * the card can skip rendering (and the request) for users without it.
 */
export const useDriverShareQuery = (fileUuid: string, enabled: boolean) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: incidentFileKeys.driverShare(scopeKey, fileUuid),
    queryFn: () => safetyPayDecisionsIncidentDriverShare(fileUuid),
    enabled: Boolean(scopeKey && fileUuid) && enabled,
  });
};
