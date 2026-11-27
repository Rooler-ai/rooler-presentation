"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import type { QueryScope } from "@/shared/api/create-query-keys";
import type {
  LearnerPermitCreate,
  LicenseKindRead,
  LicenseKindSet,
} from "@/shared/api/generated/models";
import {
  safetyTicketsAddLearnerPermit,
  safetyTicketsDeleteLearnerPermit,
  safetyTicketsGetLicenseKind,
  safetyTicketsSetLicenseKind,
} from "@/shared/api/generated/safety-tickets/safety-tickets";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { safetyKeys } from "../api";

/**
 * Under the compliance root: a license-kind write re-checks the driver's
 * compliance items, and a compliance write (the board's `set_license_kind`)
 * changes this read — one invalidation reaches both, and so does realtime
 * (`area = "compliance"`).
 */
export const licenseKindKey = (scopeKey: QueryScope, driverUuid: string) =>
  safetyKeys.sub(scopeKey, "compliance", "license-kind", driverUuid);

/**
 * `GET /safety/drivers/{uuid}/license-kind` (handoff safety 14 §0): CDL /
 * regular / unknown (null), its source and date, the `suggested_kind` from the
 * endorsements (a pre-fill only), the current learner's permit and `holder`.
 * Needs `compliance:read`.
 */
export function useDriverLicenseKind(driverUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.COMPLIANCE_READ);
  return useQuery({
    queryKey: licenseKindKey(scopeKey, driverUuid ?? ""),
    queryFn: () => safetyTicketsGetLicenseKind(driverUuid ?? ""),
    enabled: Boolean(scopeKey) && canRead && Boolean(driverUuid),
  });
}

/** Puts the answer in the cache and refetches the compliance board (its items were re-checked). */
const useApplyLicenseKind = (driverUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useCallback(
    (read: LicenseKindRead | null) => {
      if (read) queryClient.setQueryData(licenseKindKey(scopeKey, driverUuid), read);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "compliance") }),
        queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) }),
      ]);
    },
    [queryClient, scopeKey, driverUuid],
  );
};

/**
 * `PUT /safety/drivers/{uuid}/license-kind` — `{license_kind, source}`. Needs
 * `compliance:update`. The caller shows a failure (`showApiErrorToast`).
 */
export function useSetDriverLicenseKind(driverUuid: string) {
  const apply = useApplyLicenseKind(driverUuid);
  return useMutation({
    mutationKey: ["safety", "license-kind", "set", driverUuid],
    mutationFn: (body: LicenseKindSet) => safetyTicketsSetLicenseKind(driverUuid, body),
    onSuccess: (read) => apply(read),
  });
}

/** `POST /safety/drivers/{uuid}/learner-permits` — a CLP; the answer is the new license-kind read. */
export function useAddLearnerPermit(driverUuid: string) {
  const apply = useApplyLicenseKind(driverUuid);
  return useMutation({
    mutationKey: ["safety", "license-kind", "add-permit", driverUuid],
    mutationFn: (body: LearnerPermitCreate) => safetyTicketsAddLearnerPermit(driverUuid, body),
    onSuccess: (read) => apply(read),
  });
}

/** `DELETE /safety/drivers/{uuid}/learner-permits/{permit_uuid}` — one entered by mistake. */
export function useRemoveLearnerPermit(driverUuid: string) {
  const apply = useApplyLicenseKind(driverUuid);
  return useMutation({
    mutationKey: ["safety", "license-kind", "remove-permit", driverUuid],
    mutationFn: (permitUuid: string) => safetyTicketsDeleteLearnerPermit(driverUuid, permitUuid),
    // The license-kind read sits under the compliance root, so this refetches it too.
    onSuccess: () => apply(null),
  });
}
