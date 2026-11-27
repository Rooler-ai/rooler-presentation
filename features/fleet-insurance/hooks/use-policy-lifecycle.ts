"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  fileManagementListFilesAndFolders,
  fileManagementUploadFile,
} from "@/shared/api/generated/file-management/file-management";
import {
  fleetInsuranceRecordCancellation,
  fleetInsuranceRenewPolicy,
  fleetInsuranceSetReporting,
  fleetInsuranceWithdrawCancellation,
} from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import type { CancellationIn, RenewIn, ReportingIn } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";
import { ENTITY_SOURCES } from "@/shared/ui/entity-select";

import { fleetInsuranceKeys } from "../api/query-keys";
import { useRefreshOutsideInsurance } from "./use-refresh-outside";

/**
 * A policy's lifecycle changes the policies and the coverages under them, the
 * liability tab, who is covered on a date, and (through the re-evaluated company
 * items) the compliance items and the truck / trailer insurance cards.
 */
function useInvalidatePolicyLifecycle() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const refreshOutside = useRefreshOutsideInsurance();
  return () =>
    Promise.all([
      ...[
        fleetInsuranceKeys.policiesAll(scopeKey),
        fleetInsuranceKeys.coverages(scopeKey),
        fleetInsuranceKeys.liability(scopeKey),
        fleetInsuranceKeys.sub(scopeKey, "coverage-lookup"),
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      refreshOutside(),
    ]);
}

export function useSetPolicyReportingMutation() {
  const invalidate = useInvalidatePolicyLifecycle();
  return useMutation({
    mutationKey: ["fleet-insurance", "policies", "reporting"],
    mutationFn: ({ policyUuid, body }: { policyUuid: string; body: ReportingIn }) =>
      fleetInsuranceSetReporting(policyUuid, body),
    onSettled: invalidate,
  });
}

export function useRecordCancellationMutation() {
  const invalidate = useInvalidatePolicyLifecycle();
  return useMutation({
    mutationKey: ["fleet-insurance", "policies", "cancellation", "record"],
    mutationFn: ({ policyUuid, body }: { policyUuid: string; body: CancellationIn }) =>
      fleetInsuranceRecordCancellation(policyUuid, body),
    onSettled: invalidate,
  });
}

export function useWithdrawCancellationMutation() {
  const invalidate = useInvalidatePolicyLifecycle();
  return useMutation({
    mutationKey: ["fleet-insurance", "policies", "cancellation", "withdraw"],
    mutationFn: (policyUuid: string) => fleetInsuranceWithdrawCancellation(policyUuid),
    onSettled: invalidate,
  });
}

export function useRenewPolicyMutation() {
  const invalidate = useInvalidatePolicyLifecycle();
  return useMutation({
    mutationKey: ["fleet-insurance", "policies", "renew"],
    mutationFn: ({ policyUuid, body }: { policyUuid: string; body: RenewIn }) =>
      fleetInsuranceRenewPolicy(policyUuid, body),
    onSettled: invalidate,
  });
}

/** The company's system "Insurance" documents folder (`app/core/queries/system_folders.py`). */
const COMPANY_INSURANCE_FOLDER = "company_insurance";

/**
 * Stores a notice of cancellation and answers its `file_uuid`. A policy isn't a
 * file-manager owner, and the route only needs a file of the organization, so
 * it goes to the owning company's Insurance documents.
 */
async function uploadCancellationFile(
  companyUuid: string | undefined,
  file: File,
): Promise<string> {
  if (!companyUuid) throw new Error("The policy's company isn't known.");
  const listing = await fileManagementListFilesAndFolders({
    owner_type: "companies",
    owner_uuid: companyUuid,
    page: 1,
    limit: 100,
  });
  const folder = listing.folders.find((f) => f.name === COMPANY_INSURANCE_FOLDER);
  if (!folder) throw new Error("The company's Insurance documents folder wasn't found.");
  const uploaded = await fileManagementUploadFile({
    owner_type: "companies",
    owner_uuid: companyUuid,
    folder_uuid: folder.uuid,
    files: [file],
  });
  const uuid = uploaded.files[0]?.uuid;
  if (!uuid) throw new Error("The upload didn't return a file.");
  return uuid;
}

export function useUploadCancellationFileMutation() {
  return useMutation({
    mutationKey: ["fleet-insurance", "policies", "cancellation", "upload"],
    mutationFn: ({ companyUuid, file }: { companyUuid: string | undefined; file: File }) =>
      uploadCancellationFile(companyUuid, file),
  });
}

/** The renewal owner's name. Undefined while loading or when it can't be read, so the row hides. */
export function usePolicyUserName(userUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetInsuranceKeys.sub(scopeKey, "user-name", userUuid ?? ""),
    queryFn: () => ENTITY_SOURCES.user.resolve(userUuid as string),
    select: (option) => option?.label,
    enabled: Boolean(scopeKey && userUuid),
    retry: false,
    staleTime: 5 * 60_000,
  }).data;
}
