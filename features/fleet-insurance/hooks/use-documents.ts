"use client";

import { useEffect, useMemo, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  fleetInsuranceAddEntry,
  fleetInsuranceConfirmDocument,
  fleetInsuranceDecideEntries,
  fleetInsuranceGetDocument,
  fleetInsuranceListDocuments,
  fleetInsuranceScheduleCheck,
  fleetInsuranceUploadDocument,
} from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import type {
  BodyFleetInsuranceUploadDocument,
  DocumentConfirm,
  EntryDecision,
  FleetInsuranceListDocumentsParams,
  InsuranceDocumentDetail,
  ManualEntryCreate,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { fleetInsuranceKeys } from "../api/query-keys";
import { documentStatuses, finishedReads, readingPollInterval } from "../lib/documents";
import { useRefreshOutsideInsurance } from "./use-refresh-outside";
import { useScopeKey } from "@/shared/tenancy";

/** The newest documents the Documents tab lists. */
const DOCUMENTS_LIST_LIMIT = 100;

/** Per active coverage: the last schedule, missing units, sold units still listed, open items. */
export function useScheduleCheckQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  return useQuery({
    queryKey: fleetInsuranceKeys.scheduleCheck(scopeKey),
    queryFn: () => fleetInsuranceScheduleCheck(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * When a read ends (`reading` → `extracted` / `unreadable`) the schedule
 * check, the notices (a read can open "Send the insurer notice") and the
 * other slices' insurance views are stale. Watched in an effect against the
 * previous snapshot — never inside a `queryFn`, where invalidating a prefix
 * that holds the query's own key cancels and restarts it in a loop.
 * `alsoLists` (the detail page) refreshes the documents list too; the list
 * hook leaves it out — it just fetched it.
 */
function useRefreshWhenReadFinishes(
  docs: ReadonlyArray<{ uuid: string; status: string }> | undefined,
  { alsoLists }: { alsoLists: boolean },
) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refreshOutside = useRefreshOutsideInsurance();
  const previous = useRef<Map<string, string> | null>(null);

  useEffect(() => {
    if (!docs) return;
    const finished = finishedReads(previous.current, docs);
    previous.current = documentStatuses(docs);
    if (finished.length === 0) return;
    void Promise.all([
      alsoLists
        ? queryClient.invalidateQueries({
            queryKey: [...fleetInsuranceKeys.documentsAll(scopeKey), "list"],
          })
        : undefined,
      queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.scheduleCheck(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.noticesAll(scopeKey) }),
      refreshOutside(),
    ]).catch(logger.captureException);
  }, [docs, alsoLists, scopeKey, queryClient, refreshOutside]);
}

/**
 * Uploaded documents, newest first. While any scan is still `reading` the
 * list is re-read every 5 s (every 60 s once the read is past 30 minutes,
 * until the backend's sweep ends it); when a read finishes, the schedule
 * check and the notices are refetched with it.
 */
export function useInsuranceDocumentsQuery(params: FleetInsuranceListDocumentsParams = {}) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  const fullParams = { limit: DOCUMENTS_LIST_LIMIT, ...params };

  const query = useQuery({
    queryKey: fleetInsuranceKeys.documents(scopeKey, fullParams),
    queryFn: () => fleetInsuranceListDocuments(fullParams),
    enabled: Boolean(scopeKey) && canRead,
    refetchInterval: (q) => readingPollInterval(q.state.data),
  });
  useRefreshWhenReadFinishes(query.data, { alsoLists: false });
  return query;
}

/**
 * One document with its entries, pages, terms and review. A scan still
 * `reading` is re-read every 5 s, every 60 s once it is past 30 minutes,
 * until it ends `extracted` / `unreadable`; the moment it ends, the list, the
 * schedule check and the notices are refreshed.
 */
export function useInsuranceDocumentQuery(documentUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);

  const query = useQuery({
    queryKey: fleetInsuranceKeys.document(scopeKey, documentUuid),
    queryFn: () => fleetInsuranceGetDocument(documentUuid),
    enabled: Boolean(scopeKey) && Boolean(documentUuid) && canRead,
    refetchInterval: (q) => readingPollInterval(q.state.data ? [q.state.data] : undefined),
  });
  const docs = useMemo(() => (query.data ? [query.data] : undefined), [query.data]);
  useRefreshWhenReadFinishes(docs, { alsoLists: true });
  return query;
}

/** After any write: the answer is the document, then every insurance read is stale. */
function useDocumentWriteSettled() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refreshOutside = useRefreshOutsideInsurance();
  return (detail: InsuranceDocumentDetail) => {
    queryClient.setQueryData(fleetInsuranceKeys.document(scopeKey, detail.uuid), detail);
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.all(scopeKey) }),
      refreshOutside(),
    ]).catch(logger.captureException);
  };
}

/**
 * `POST /fleet/insurance/documents` — 201 (an export, read) or 202 (a scan,
 * `reading`). A 422 whose detail carries `document_uuid` kept the file: the
 * caller opens it for manual entry (`readKeptDocumentUuid`).
 */
export function useUploadInsuranceDocumentMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const settled = useDocumentWriteSettled();
  return useMutation({
    mutationFn: (body: BodyFleetInsuranceUploadDocument) => fleetInsuranceUploadDocument(body),
    onSuccess: settled,
    onError: () => {
      // An unreadable export is still a new document on the list.
      void queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.all(scopeKey) });
    },
  });
}

/** `PATCH …/entries` — every pending row decision in one call. */
export function useDecideEntriesMutation(documentUuid: string) {
  const settled = useDocumentWriteSettled();
  return useMutation({
    mutationFn: (entries: EntryDecision[]) =>
      fleetInsuranceDecideEntries(documentUuid, { entries }),
    onSuccess: settled,
  });
}

/** `POST …/entries` — a VIN typed by hand (turns an unreadable document `extracted`). */
export function useAddEntryMutation(documentUuid: string) {
  const settled = useDocumentWriteSettled();
  return useMutation({
    mutationFn: (body: ManualEntryCreate) => fleetInsuranceAddEntry(documentUuid, body),
    onSuccess: settled,
  });
}

/** `POST …/confirm` — the terms and the list; the schedule check runs right after (`sync`). */
export function useConfirmDocumentMutation(documentUuid: string) {
  const settled = useDocumentWriteSettled();
  return useMutation({
    mutationFn: (body: DocumentConfirm) => fleetInsuranceConfirmDocument(documentUuid, body),
    onSuccess: settled,
  });
}
