"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { QueryScope } from "@/shared/api/create-query-keys";
import {
  hrHiringConsentsCopyConsentLink,
  hrHiringConsentsDownloadSignedDocument,
  hrHiringConsentsDownloadSignedPacket,
  hrHiringConsentsGetConsents,
  hrHiringConsentsSendConsents,
} from "@/shared/api/generated/hr-hiring-consents/hr-hiring-consents";
import type { ConsentRequestRead, ConsentSendRequest } from "@/shared/api/generated/models";
import { getApiErrorMessage, logger, saveObjectUrl, readBlobErrorBody } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";

import { hrCandidatesKeys } from "../api/query-keys";
import { signedConsentFilename } from "../lib/consents-format";
import { agencySettingsPath, missingAgenciesOf } from "../lib/missing-agencies";

const consentsKey = (scopeKey: QueryScope, uuid: string) =>
  hrCandidatesKeys.sub(scopeKey, "consents", uuid);

/**
 * The case's consent packets (`GET /hr/hiring-cases/{uuid}/consents` →
 * `ConsentPacketRead`): every packet newest first, what is in force and which
 * required documents are missing. Off without `hiring_consent:read`.
 */
export function useCandidateConsentsQuery(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_CONSENT_READ);

  return useQuery({
    queryKey: consentsKey(scopeKey, candidateUuid),
    queryFn: () => hrHiringConsentsGetConsents(candidateUuid),
    enabled: Boolean(scopeKey) && Boolean(candidateUuid) && canRead,
    // The driver signs on a public page in another tab or device and nothing
    // pushes it here yet (no hiring realtime): refetch when the recruiter comes back.
    refetchOnWindowFocus: true,
  });
}

/**
 * Send or resend the packet (`POST …/consents/send`): a new send revokes the
 * open packet and its link. The answer says what each channel did (sent /
 * queued for quiet hours / skipped with a reason). The Consents step, its
 * blockers and the activity feed change server-side, so all three refetch.
 */
export function useSendConsentsMutation(candidateUuid: string) {
  const refresh = useRefreshConsents(candidateUuid);

  return useMutation({
    mutationFn: (body: ConsentSendRequest) => hrHiringConsentsSendConsents(candidateUuid, body),
    onSuccess: refresh,
  });
}

/**
 * The toast for a refused send or copy link. A 409 for screening agencies the
 * company hasn't named yet keeps the backend's sentence and, for whoever can
 * open the hiring settings, adds "Set up agencies" — straight to the card.
 */
export function useConsentErrorToast() {
  const router = useScopedRouter();
  const canOpenSettings = useCan(PERMISSIONS.HIRING_SETTINGS_READ);

  return (error: unknown, fallback: string) => {
    const missing = missingAgenciesOf(error);
    if (!missing) {
      showApiErrorToast(error, fallback);
      return;
    }
    showErrorToast(
      getApiErrorMessage(error, fallback),
      canOpenSettings
        ? {
            action: {
              label: "Set up agencies",
              onClick: () => router.push(agencySettingsPath()),
            },
          }
        : {},
    );
  };
}

/** Refetch what a consent command changes server-side: the packets, the case (step, blockers) and the feed. */
function useRefreshConsents(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: consentsKey(scopeKey, candidateUuid) }),
      queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
      }),
      queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.activity(scopeKey, candidateUuid),
      }),
    ]);
}

/** A `ClipboardItem` that takes a promise keeps the click's activation while the POST runs (Safari). */
const canWritePendingClipboard = () =>
  typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";

/**
 * "Copy link" (`POST …/consents/link` → `{url, expires_at}`): a fresh link for
 * the open packet, sent nowhere — what the driver already ticked is kept, but
 * the previous link stops working. With no open packet it opens one. Once
 * every consent is signed it answers 409, so the body hides the button then.
 */
export function useCopyConsentLink(candidateUuid: string) {
  const refresh = useRefreshConsents(candidateUuid);
  const showConsentError = useConsentErrorToast();

  const copy = useMutation({
    mutationFn: () => hrHiringConsentsCopyConsentLink(candidateUuid),
    onSuccess: refresh,
    onError: (error) => showConsentError(error, "Couldn't create a consent link."),
  });

  const copyLink = async () => {
    const link = copy.mutateAsync();
    try {
      if (canWritePendingClipboard()) {
        const text = link.then((l) => new Blob([l.url], { type: "text/plain" }));
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
      } else {
        await navigator.clipboard.writeText((await link).url);
      }
      showSuccessToast("Consent link copied — the previous link no longer works");
    } catch (error) {
      // A refused POST has had its toast from `onError`; only the clipboard is left to report.
      const linkFailed = await link.then(
        () => false,
        () => true,
      );
      if (linkFailed) return;
      logger.captureException(error, { source: "copyConsentLink" });
      showErrorToast("Could not copy to clipboard");
    }
  };

  return { copyLink, isCopying: copy.isPending };
}

/**
 * "Download signed copy": the packet's combined signed PDF with its evidence
 * page (`GET …/consents/{request_uuid}/signed.pdf`, `hiring_consent:read`).
 * The route answers the PDF bytes (200, no storage redirect) — the generated
 * function is typed `void`, so it is fetched as a blob and saved under a dated
 * name.
 */
export function useDownloadSignedConsents(candidateUuid: string) {
  return useMutation({
    mutationFn: async (request: ConsentRequestRead) => {
      let blob: Blob;
      try {
        blob = (await hrHiringConsentsDownloadSignedPacket(candidateUuid, request.uuid, {
          responseType: "blob",
        })) as unknown as Blob;
      } catch (error) {
        await readBlobErrorBody(error);
        throw error;
      }
      const url = URL.createObjectURL(blob);
      try {
        saveObjectUrl(url, signedConsentFilename(request));
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    onError: (error) => showApiErrorToast(error, "Couldn't download the signed consents."),
  });
}

/**
 * One document's signed copy (`GET …/consents/{request_uuid}/documents/{doc_key}/signed.pdf`,
 * `hiring_consent:read`) — e.g. the PEV card's signed release, addressed by
 * the request's `release` reference. The route answers 200 with the PDF bytes
 * (no storage redirect, so no bucket CORS involved); fetched as a blob and
 * saved under `filename`. The caller toasts a failure.
 */
export function useDownloadSignedConsentDocument(candidateUuid: string) {
  return useMutation({
    mutationFn: async ({
      requestUuid,
      docKey,
      filename,
    }: {
      requestUuid: string;
      docKey: string;
      filename: string;
    }) => {
      let blob: Blob;
      try {
        blob = (await hrHiringConsentsDownloadSignedDocument(candidateUuid, requestUuid, docKey, {
          responseType: "blob",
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
    },
  });
}
