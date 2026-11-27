import { useCallback, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import type {
  DataQsDraftCreate,
  DataQsPackageRead,
  DataQsRequestRead,
  DataQsRequestUpdate,
} from "@/shared/api/generated/models";
import {
  inspectionsCreateDataqsDraft,
  inspectionsGetDataqsRequestDetail,
  inspectionsGetDataqsRequestPackage,
  inspectionsListInspectionDataqsRequests,
  inspectionsPatchDataqsRequest,
} from "@/shared/api/generated/inspections/inspections";
import { safetyDisputesPostDisputeFile } from "@/shared/api/generated/safety-disputes/safety-disputes";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { inspectionsKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * §33 DataQs (`docs/guides/fleet/01-driver-inspections-matching.md`): draft a
 * request from an inspection, package it as a ZIP, record the number staff got
 * from DataQs and the outcome. Errors are the caller's to show with
 * `showApiErrorToast` — the backend's `detail` is written for people.
 */

/** The inspection's DataQs requests, newest first (`dataqs:read`). */
export function useInspectionDataQsRequestsQuery(inspectionUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: inspectionsKeys.dataqs(scopeKey, inspectionUuid ?? ""),
    queryFn: () => inspectionsListInspectionDataqsRequests(inspectionUuid!),
    enabled: Boolean(scopeKey && inspectionUuid),
  });
}

/** One request — the draft, its evidence, where it stands. */
export function useDataQsRequestQuery(requestUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: inspectionsKeys.dataqsRequest(scopeKey, requestUuid ?? ""),
    queryFn: () => inspectionsGetDataqsRequestDetail(requestUuid!),
    enabled: Boolean(scopeKey && requestUuid),
  });
}

/**
 * The caches a DataQs write can change besides the request itself: every
 * inspection's request list (a crash request has no inspection uuid), the
 * driver tab, whose rows carry the DataQs state, and Safety › Disputes (the
 * dispute behind a request, its board and the tab badge).
 */
function useInvalidateDataQsReads() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: inspectionsKeys.dataqsLists(scopeKey) });
    void queryClient.invalidateQueries({ queryKey: inspectionsKeys.driverTabs(scopeKey) });
    void queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "disputes") });
    void queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) });
  };
}

/** After a DataQs write: the answer replaces the cached request; the lists that show it refetch. */
function useApplyDataQsRequest() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateDataQsReads();
  return (request: DataQsRequestRead) => {
    queryClient.setQueryData(inspectionsKeys.dataqsRequest(scopeKey, request.uuid), request);
    invalidate();
  };
}

/** "Challenge in DataQs" — drafts a request (`dataqs:write`); nothing is filed with FMCSA. */
export function useCreateDataQsDraftMutation(inspectionUuid: string) {
  const apply = useApplyDataQsRequest();
  return useMutation({
    mutationFn: (body: DataQsDraftCreate) => inspectionsCreateDataqsDraft(inspectionUuid, body),
    onSuccess: apply,
  });
}

/** Save the text, mark as filed, record the outcome (`dataqs:write`). */
export function usePatchDataQsRequestMutation() {
  const apply = useApplyDataQsRequest();
  return useMutation({
    mutationFn: ({ requestUuid, body }: { requestUuid: string; body: DataQsRequestUpdate }) =>
      inspectionsPatchDataqsRequest(requestUuid, body),
    onSuccess: apply,
  });
}

/**
 * Fill a missing evidence slot of a dispute-backed request (`POST
 * /safety/disputes/{uuid}/files`, `evidence_for: "request"`), then refetch the
 * request — the next package is rebuilt with the file.
 */
export function useUploadDataQsEvidenceMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateDataQsReads();
  return useMutation({
    mutationFn: ({
      disputeUuid,
      evidenceKey,
      file,
    }: {
      requestUuid: string;
      disputeUuid: string;
      evidenceKey: string;
      file: File;
    }) =>
      safetyDisputesPostDisputeFile(disputeUuid, {
        file,
        evidence_for: "request",
        evidence_key: evidenceKey,
      }),
    onSuccess: (_dispute, { requestUuid }) => {
      void queryClient.invalidateQueries({
        queryKey: inspectionsKeys.dataqsRequest(scopeKey, requestUuid),
      });
      // Also refetches Safety › Disputes (`safetyKeys` area `disputes`), which shows the file.
      invalidate();
    },
  });
}

/**
 * "Download package (ZIP)": the signed link (valid `expires_in` seconds) is
 * started as a download in place — a temporary `<a download>` click; a ZIP
 * never replaces the page, so no tab is opened. A 409 ("Upload the missing
 * file first: …") is toasted. Building it marks `package_ready`, so the
 * request refetches.
 */
export function useOpenDataQsPackage() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const [pendingUuid, setPendingUuid] = useState<string | null>(null);

  const open = useCallback(
    async (requestUuid: string, rebuild = false): Promise<DataQsPackageRead | null> => {
      setPendingUuid(requestUuid);
      try {
        const pkg = await inspectionsGetDataqsRequestPackage(
          requestUuid,
          rebuild ? { rebuild: true } : undefined,
        );
        startDownload(pkg.url);
        void queryClient.invalidateQueries({
          queryKey: inspectionsKeys.dataqsRequest(scopeKey, requestUuid),
        });
        return pkg;
      } catch (error) {
        logger.captureException(error, { source: "inspection/dataqs/package" });
        showApiErrorToast(error, "Couldn't build the DataQs package.");
        return null;
      } finally {
        setPendingUuid(null);
      }
    },
    [scopeKey, queryClient],
  );

  return { open, pendingUuid };
}

function startDownload(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = "";
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}
