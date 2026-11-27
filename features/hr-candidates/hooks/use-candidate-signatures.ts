"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";
import {
  hrHiringSignaturesCountersignLink,
  hrHiringSignaturesDownloadSignedCopies,
  hrHiringSignaturesDriverSigningLink,
  hrHiringSignaturesListCountersigners,
  hrHiringSignaturesListCaseSignaturePackages,
  hrHiringSignaturesListSignatureTemplates,
  hrHiringSignaturesRemindSignaturePackage,
  hrHiringSignaturesResendSignaturePackage,
  hrHiringSignaturesSendCaseSignaturePackage,
  hrHiringSignaturesVoidSignaturePackage,
} from "@/shared/api/generated/hr-hiring-signatures/hr-hiring-signatures";
import type { SignaturePackageResend } from "@/shared/api/generated/models";
import { saveObjectUrl } from "@/shared/lib/download-file";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { readBlobErrorBody } from "@/shared/lib";

import type { QueryScope } from "@/shared/api/create-query-keys";

import { hrCandidatesKeys } from "../api/query-keys";

/**
 * The candidate's e-signature packages (docs/guides/hr/07-signatures.md).
 * Note the path: `/hr/hiring/cases/{case_uuid}/…`, not `/hiring-cases/`. The
 * candidate uuid is the case uuid.
 */
const signaturesKey = (scopeKey: QueryScope, candidateUuid: string) =>
  hrCandidatesKeys.sub(scopeKey, "signatures", candidateUuid);

/**
 * `GET /hr/hiring/cases/{case_uuid}/signature-packages` → `CaseSignaturesRead`:
 * every package newest first, plus the first-day form line. Off without
 * `signature:read`.
 */
export function useCandidateSignaturesQuery(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);

  return useQuery({
    queryKey: signaturesKey(scopeKey, candidateUuid),
    queryFn: () => hrHiringSignaturesListCaseSignaturePackages(candidateUuid),
    enabled: Boolean(scopeKey) && Boolean(candidateUuid) && canRead,
  });
}

/**
 * `GET /hr/hiring/signature-templates?position_type=` — the templates the
 * backend picks "Send a package" from (see `chooseContractTemplate`), read to
 * know whether the one it will send needs a carrier countersigner. Pass
 * `enabled` only while Send is offered. Off without `signature:read`.
 */
export function useSignatureTemplatesQuery(
  positionType: string | null | undefined,
  enabled: boolean,
) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.sub(scopeKey, "signature-templates", positionType ?? ""),
    queryFn: () => hrHiringSignaturesListSignatureTemplates({ position_type: positionType }),
    enabled: Boolean(scopeKey) && Boolean(positionType) && canRead && enabled,
  });
}

/**
 * `GET /hr/hiring/signature-countersigners` → `CountersignerRead[]`: the
 * active members whose role holds `signature:countersign` (and who have an
 * email) — the only people "Send a package" may name as the lease's carrier
 * signer. Pass `enabled` only while the picker is open. Off without
 * `signature:send`.
 */
export function useSignatureCountersignersQuery(enabled: boolean) {
  const scopeKey = useScopeKey();
  const canSend = useCan(PERMISSIONS.SIGNATURE_SEND);

  return useQuery({
    queryKey: hrCandidatesKeys.sub(scopeKey, "signature-countersigners"),
    queryFn: () => hrHiringSignaturesListCountersigners(),
    enabled: Boolean(scopeKey) && canSend && enabled,
  });
}

/**
 * The package commands — Send, Remind, Resend (new email / after a decline),
 * Void. Each answers with a package, not the case, so the packages and the
 * hiring case refetch: sending moves the `contract_forms` step and the
 * blockers derive from the newest package. The caller toasts errors with
 * `showApiErrorToast` (400 / 409 / 429 / 503 details are user-ready).
 *
 * The one-package routes stay one company (doc 12 §2.22): `companyUuid` — the
 * package row's `company.uuid` — pins them under several selected companies
 * (`companyRequestOptions`); Send lands in the case's company by itself.
 */
export function useCandidateSignatureMutations(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: signaturesKey(scopeKey, candidateUuid) }),
      queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
      }),
    ]);

  const send = useMutation({
    // The backend picks the template from the case's position. Without a
    // countersigner the sender countersigns the lease (400 unless they may).
    mutationFn: ({ countersignerUserUuid }: { countersignerUserUuid?: string | null }) =>
      hrHiringSignaturesSendCaseSignaturePackage(
        candidateUuid,
        countersignerUserUuid ? { countersigner_user_uuid: countersignerUserUuid } : {},
      ),
    onSuccess: refresh,
  });

  const remind = useMutation({
    mutationFn: ({
      packageUuid,
      companyUuid,
    }: {
      packageUuid: string;
      companyUuid?: string | null;
    }) => hrHiringSignaturesRemindSignaturePackage(packageUuid, companyRequestOptions(companyUuid)),
    onSuccess: refresh,
  });

  const resend = useMutation({
    mutationFn: ({
      packageUuid,
      body,
      companyUuid,
    }: {
      packageUuid: string;
      body: SignaturePackageResend;
      companyUuid?: string | null;
    }) =>
      hrHiringSignaturesResendSignaturePackage(
        packageUuid,
        body,
        companyRequestOptions(companyUuid),
      ),
    onSuccess: refresh,
  });

  const voidPackage = useMutation({
    mutationFn: ({
      packageUuid,
      reason,
      companyUuid,
    }: {
      packageUuid: string;
      reason?: string;
      companyUuid?: string | null;
    }) =>
      hrHiringSignaturesVoidSignaturePackage(
        packageUuid,
        reason ? { reason } : {},
        companyRequestOptions(companyUuid),
      ),
    onSuccess: refresh,
  });

  return { send, remind, resend, voidPackage };
}

/** "Copy signing link": the driver's Documenso URL. Throws what the request threw. */
export async function fetchDriverSigningLink(
  packageUuid: string,
  companyUuid?: string | null,
): Promise<string> {
  const { url } = await hrHiringSignaturesDriverSigningLink(
    packageUuid,
    companyRequestOptions(companyUuid),
  );
  return url;
}

/**
 * "Countersign the lease": opens the carrier signer's Documenso page in a new
 * tab. Call it straight from the click — the tab opens before the request, or
 * the browser blocks it as a popup. Throws what the request threw.
 */
export async function openCountersignLink(
  packageUuid: string,
  companyUuid?: string | null,
): Promise<void> {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  try {
    const { url } = await hrHiringSignaturesCountersignLink(
      packageUuid,
      companyRequestOptions(companyUuid),
    );
    if (tab) tab.location.href = url;
    else window.location.assign(url);
  } catch (error) {
    tab?.close();
    throw error;
  }
}

/**
 * "Download signed copies": the package's zip (every signed copy plus
 * Documenso's certificate). Throws what the request threw, its JSON body read.
 */
export async function downloadSignedCopies(
  packageUuid: string,
  filename: string,
  companyUuid?: string | null,
): Promise<void> {
  let blob: Blob;
  try {
    blob = (await hrHiringSignaturesDownloadSignedCopies(packageUuid, {
      responseType: "blob",
      ...companyRequestOptions(companyUuid),
    })) as unknown as Blob;
  } catch (error) {
    await readBlobErrorBody(error);
    throw error;
  }
  const url = URL.createObjectURL(blob);
  try {
    saveObjectUrl(url, filename);
  } finally {
    URL.revokeObjectURL(url);
  }
}
