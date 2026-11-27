"use client";

import { useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import {
  inspectionsGetDataqsRequestPackage,
  inspectionsPatchDataqsRequest,
} from "@/shared/api/generated/inspections/inspections";
import type {
  CandidateDismiss,
  CourtResultCreate,
  CourtUpdate,
  DataQsRequestUpdate,
  DisputeCandidateUpdate,
  DisputeCreate,
  DisputeDetail,
  DisputeUpdate,
} from "@/shared/api/generated/models";
import {
  safetyDisputesDeleteDisputeFile,
  safetyDisputesDismissDisputeCandidate,
  safetyDisputesOpenDispute,
  safetyDisputesPatchDispute,
  safetyDisputesPostCourtResult,
  safetyDisputesPostDisputeFile,
  safetyDisputesPostPaymentHold,
  safetyDisputesPostReconsideration,
  safetyDisputesPutDisputeCourt,
  safetyDisputesUpdateDisputeCandidate,
} from "@/shared/api/generated/safety-disputes/safety-disputes";
import { notesFeatureApi } from "@/shared/lib/notes";
import { downloadFromSignedUrl } from "@/shared/lib";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { disputesKeys } from "../api/disputes-keys";
import { inspectionKeys } from "./use-disputes-queries";
import { useScopeKey } from "@/shared/tenancy";

/** Notes on a dispute (`POST /core/notes`); they show up on the dispute's timeline. */
const DISPUTE_NOTE_OWNER_TYPE = "safety_disputes";

/**
 * After a write: refetch everything under the Disputes area except the detail
 * we already hold fresh, the tab badges, and the boards a dispute moves
 * (an opened dispute clears an inspection's "Not ours" card; a decision moves
 * points and crash preventability).
 */
function useRefreshAfterDisputeWrite() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useCallback(
    (fresh?: DisputeDetail, staleDetailUuid?: string) => {
      if (fresh) queryClient.setQueryData(disputesKeys.detail(scopeKey, fresh.uuid), fresh);
      const keepUuid = fresh?.uuid;
      const detailKey = (uuid: string) => disputesKeys.detail(scopeKey, uuid);
      void queryClient.invalidateQueries({
        queryKey: disputesKeys.area(scopeKey),
        predicate: (query) => {
          if (!keepUuid) return true;
          const key = query.queryKey;
          const kept = detailKey(keepUuid);
          return !(key.length === kept.length && key.every((part, i) => part === kept[i]));
        },
      });
      if (staleDetailUuid) {
        void queryClient.invalidateQueries({ queryKey: detailKey(staleDetailUuid) });
      }
      void queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "inspections") });
      // The inspection page's own reads (the dispute page shares its detail).
      void queryClient.invalidateQueries({ queryKey: inspectionKeys.all(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "violations") });
      void queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "crashes") });
      void queryClient.invalidateQueries({ queryKey: safetyKeys.smsOutlook(scopeKey) });
    },
    [scopeKey, queryClient],
  );
}

/** `POST /disputes`. The panel renders errors inline (the 409 links the existing dispute). */
export function useOpenDisputeMutation() {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: (body: DisputeCreate) => safetyDisputesOpenDispute(body),
    onSuccess: (detail) => refresh(detail),
  });
}

/** Owner / target date / title, or withdraw. */
export function usePatchDisputeMutation(uuid: string) {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: (body: DisputeUpdate) => safetyDisputesPatchDispute(uuid, body),
    onSuccess: (detail) => refresh(detail),
    onError: (error) => showApiErrorToast(error, "Couldn't save the dispute."),
  });
}

export function usePutCourtMutation(uuid: string) {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: (body: CourtUpdate) => safetyDisputesPutDisputeCourt(uuid, body),
    onSuccess: (detail) => {
      refresh(detail);
      showSuccessToast("Court details saved");
    },
    onError: (error) => showApiErrorToast(error, "Couldn't save the court details."),
  });
}

export function usePaymentHoldMutation(uuid: string) {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: () =>
      safetyDisputesPostPaymentHold(uuid, { notify_driver: true, notify_payroll: true }),
    onSuccess: (detail) => {
      refresh(detail);
      showSuccessToast("Ticket payment on hold");
    },
    onError: (error) => showApiErrorToast(error, "Couldn't put the ticket payment on hold."),
  });
}

/**
 * "Save the result". Court papers are a company file on the dispute (owner
 * type `safety_disputes`, via `POST …/files`, so they also join Documents);
 * the new file's uuid goes with the result as `court_papers_file_uuid`. An
 * already-uploaded uuid (a retry after the result failed) is sent as is.
 */
export function useCourtResultMutation(uuid: string) {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: async ({
      outcome,
      decidedOn,
      courtPapers,
      courtPapersUuid,
      knownDocumentUuids,
      onPapersUploaded,
    }: {
      outcome: NonNullable<CourtResultCreate["outcome"]>;
      decidedOn: string;
      courtPapers: File | null;
      /** The papers' file uuid from an earlier attempt — skips the upload. */
      courtPapersUuid: string | null;
      /** The dispute's documents before the upload — the new one is the court papers. */
      knownDocumentUuids: readonly string[];
      /** Keeps the uploaded uuid so a retry doesn't upload the papers twice. */
      onPapersUploaded: (fileUuid: string) => void;
    }) => {
      let papersUuid = courtPapersUuid;
      if (courtPapers && !papersUuid) {
        const withPapers = await safetyDisputesPostDisputeFile(uuid, {
          file: courtPapers,
          evidence_key: "court_papers",
        });
        refresh(withPapers);
        const known = new Set(knownDocumentUuids);
        papersUuid = withPapers.documents.find((doc) => !known.has(doc.uuid))?.uuid ?? null;
        if (papersUuid) onPapersUploaded(papersUuid);
      }
      return safetyDisputesPostCourtResult(uuid, {
        outcome,
        decided_on: decidedOn || null,
        court_papers_file_uuid: papersUuid,
      });
    },
    onSuccess: (detail, { outcome }) => {
      refresh(detail);
      showSuccessToast(
        outcome === "convicted" || outcome === "dismissed_with_fine"
          ? "Saved. The dispute is closed as lost."
          : "Saved. The DataQs request is drafted.",
      );
    },
    onError: (error) => showApiErrorToast(error, "Couldn't save the court result."),
  });
}

/**
 * Add a document. `evidenceKey` (with `evidence_for=request`) fills the
 * current draft's missing slot; without it the file just joins the folder.
 * The caller toasts a failure: the Documents tab sends several in a row and
 * says how many went through.
 */
export function useAddDisputeFileMutation(uuid: string) {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: ({ file, evidenceKey }: { file: File; evidenceKey?: string }) =>
      safetyDisputesPostDisputeFile(uuid, {
        file,
        ...(evidenceKey ? { evidence_for: "request", evidence_key: evidenceKey } : {}),
      }),
    onSuccess: (detail, { file, evidenceKey }) => {
      refresh(detail);
      if (!evidenceKey) showSuccessToast(`Added ${file.name}`);
      else if (detail.stage === "ready_to_file" || detail.stage === "reconsideration_ready") {
        showSuccessToast("Attached. The request is ready to file.");
      } else showSuccessToast(`Added ${file.name}`);
    },
  });
}

/**
 * Remove one of the dispute's files (`DELETE /disputes/{uuid}/files/{file}`,
 * BAC-507). The backend refuses (409, with the reason) a file a request's
 * evidence slot or the court result uses; the Documents tab toasts that
 * sentence and names the file on success.
 */
export function useDeleteDisputeFileMutation(uuid: string) {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: (fileUuid: string) => safetyDisputesDeleteDisputeFile(uuid, fileUuid),
    onSuccess: () => refresh(undefined, uuid),
    // The hook decides what the user sees (a 409 names what still uses the file).
    onError: (error) => showApiErrorToast(error, "Couldn't delete the file."),
  });
}

export function useReconsiderationMutation(uuid: string) {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: ({ whatsNew, file }: { whatsNew: string; file: File }) =>
      safetyDisputesPostReconsideration(uuid, { whats_new: whatsNew, file }),
    onSuccess: (detail) => {
      refresh(detail);
      showSuccessToast("Reconsideration drafted with the new evidence");
    },
    // The form shows a failure inline.
  });
}

/**
 * "I filed it" / "{reviewer} removed it" / "{reviewer} denied it" / the
 * request text. Returns the request, not the dispute. Each caller shows its
 * own failure — "I filed it" inline, the rest as a toast.
 */
export function usePatchDataqsRequestMutation(disputeUuid: string) {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: ({ requestUuid, body }: { requestUuid: string; body: DataQsRequestUpdate }) =>
      inspectionsPatchDataqsRequest(requestUuid, body),
    onSuccess: (_request, { body }) => {
      refresh(undefined, disputeUuid);
      if (body.status === "filed") showSuccessToast("Saved. Rooler will watch for the decision.");
      else if (body.status === "accepted") showSuccessToast("Recorded as won");
      else if (body.status === "denied") showSuccessToast("Recorded as denied");
    },
  });
}

/** "Download the package": a signed link to the ZIP, opened as a download. */
export function useDownloadPackageMutation(disputeUuid: string) {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: (requestUuid: string) => inspectionsGetDataqsRequestPackage(requestUuid),
    onSuccess: (pkg) => {
      downloadFromSignedUrl(pkg.url);
      const count = pkg.attachment_count;
      showSuccessToast(
        typeof count === "number"
          ? `Downloaded ${pkg.filename}: request text and ${count} ${count === 1 ? "attachment" : "attachments"}`
          : `Downloaded ${pkg.filename}`,
      );
      // The download lands on the timeline (`dataq.package_downloaded`).
      refresh(undefined, disputeUuid);
    },
    onError: (error) => showApiErrorToast(error, "Couldn't download the package."),
  });
}

/** "Don't file": the suggestion stays dismissed. */
export function useDismissCandidateMutation() {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body?: CandidateDismiss }) =>
      safetyDisputesDismissDisputeCandidate(uuid, body ?? null),
    onSuccess: () => {
      refresh();
      showSuccessToast("Dismissed");
    },
    onError: (error) => showApiErrorToast(error, "Couldn't dismiss the suggestion."),
  });
}

/**
 * A "Not disputed" candidate's owner and next step (`PATCH
 * /disputes/candidates/{uuid}`, BAC-505). The nightly job keeps what a person
 * set; opening a dispute for the record carries the owner over.
 */
export function useUpdateCandidateMutation() {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: DisputeCandidateUpdate }) =>
      safetyDisputesUpdateDisputeCandidate(uuid, body),
    onSuccess: () => {
      refresh();
      showSuccessToast("Saved");
    },
    onError: (error) => showApiErrorToast(error, "Couldn't save the owner and next step."),
  });
}

/** A team note on the dispute; it lands on the timeline (`kind: "note"`). */
export function useAddDisputeNoteMutation(uuid: string) {
  const refresh = useRefreshAfterDisputeWrite();
  return useMutation({
    mutationFn: (content: string) =>
      notesFeatureApi.create({ owner_type: DISPUTE_NOTE_OWNER_TYPE, owner_uuid: uuid, content }),
    onSuccess: () => {
      refresh(undefined, uuid);
      showSuccessToast("Note added");
    },
    onError: (error) => showApiErrorToast(error, "Couldn't add the note."),
  });
}
