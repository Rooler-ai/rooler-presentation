import { hashKey, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  documentSlotsAssignDriverDocument,
  documentSlotsAssignTrailerDocument,
  documentSlotsAssignTruckDocument,
  documentSlotsDriverDocumentSlots,
  documentSlotsReadDriverDocumentAgain,
  documentSlotsReadTrailerDocumentAgain,
  documentSlotsReadTruckDocumentAgain,
  documentSlotsTrailerDocumentSlots,
  documentSlotsTruckDocumentSlots,
  documentSlotsUpdateDriverDocumentDates,
  documentSlotsUpdateTrailerDocumentDates,
  documentSlotsUpdateTruckDocumentDates,
  documentSlotsUploadDriverDocument,
  documentSlotsUploadTrailerDocument,
  documentSlotsUploadTruckDocument,
} from "@/shared/api/generated/document-slots/document-slots";
import { fileManagementDeleteFilePermanently } from "@/shared/api/generated/file-management/file-management";
import type {
  BodyDocumentSlotsUploadDriverDocument,
  DocumentSlotsRead,
  SlotAssign,
  SlotDates,
} from "@/shared/api/generated/models";

import { documentSlotsKeys } from "../api/query-keys";
import { slotFiles, slotVersions } from "../lib/document-slots";
import { type DocumentSlotsOwner } from "../model/owner";
import { useScopeKey } from "@/shared/tenancy";

/**
 * An owner's Documents tab (`docs/guides/fleet/09-document-slots.md`), a
 * truck's, a trailer's or a driver's: its documents as typed slots over the
 * File Manager, the owner's other files and the linked files. Every write answers
 * with the whole tab, which goes straight into the cache, then refreshes what
 * shares the files: every other open tab (a truck page lists its hooked-up
 * trailer's slots, a trailer upload changes them), the binders and truck
 * overviews (same slots, same status), and the files / compliance caches.
 * Those slices are reached by their raw `[scope, scopeKey, …]` prefixes
 * (entities can't import features; they mirror each slice's
 * `createQueryKeys`). Errors are the caller's to show with `showApiErrorToast`.
 */

/**
 * Upload body — one shape for all three (`files`: one file on trucks and
 * trailers, one or two — a version — on drivers; `version_of` is drivers'
 * "add the back later").
 */
export type DocumentUploadBody = BodyDocumentSlotsUploadDriverDocument;

const api = {
  truck: {
    get: documentSlotsTruckDocumentSlots,
    upload: documentSlotsUploadTruckDocument,
    assign: documentSlotsAssignTruckDocument,
    updateDates: documentSlotsUpdateTruckDocumentDates,
    readAgain: documentSlotsReadTruckDocumentAgain,
  },
  trailer: {
    get: documentSlotsTrailerDocumentSlots,
    upload: documentSlotsUploadTrailerDocument,
    assign: documentSlotsAssignTrailerDocument,
    updateDates: documentSlotsUpdateTrailerDocumentDates,
    readAgain: documentSlotsReadTrailerDocumentAgain,
  },
  driver: {
    get: documentSlotsDriverDocumentSlots,
    upload: documentSlotsUploadDriverDocument,
    assign: documentSlotsAssignDriverDocument,
    updateDates: documentSlotsUpdateDriverDocumentDates,
    readAgain: documentSlotsReadDriverDocumentAgain,
  },
} as const;

/** While a file's dates are being read, poll this often (the server calls a reading older than 10 minutes failed). */
const READING_POLL_MS = 5_000;

/** Is any file of the tab still having its dates read? */
export const isReadingDocumentDates = (tab: DocumentSlotsRead | undefined): boolean =>
  Boolean(
    tab &&
    (tab.slots.some(
      (slot) =>
        slot.extraction === "pending" ||
        slotFiles(slot).some((file) => file.extraction === "pending") ||
        slotVersions(slot).some((version) => version.extraction === "pending"),
    ) ||
      (tab.other_files ?? []).some((file) => file.extraction === "pending")),
  );

/**
 * `GET /{trucks|trailers|drivers}/{uuid}/document-slots` (`truck:read` /
 * `trailer:read` / `driver:read`). While a reading is pending it polls: `document_slots.changed`
 * on the fleet channel refetches too, but that channel can be off, and the
 * reading must still settle.
 */
export function useDocumentSlotsQuery(owner: DocumentSlotsOwner | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: documentSlotsKeys.tab(scopeKey, owner ?? { type: "truck", uuid: "" }),
    queryFn: () => api[owner!.type].get(owner!.uuid),
    enabled: Boolean(scopeKey && owner?.uuid),
    refetchInterval: (query) =>
      isReadingDocumentDates(query.state.data) ? READING_POLL_MS : false,
  });
}

function useAfterDocumentWrite(owner: DocumentSlotsOwner) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const companyKey = scopeKey ?? "none";
  return (tab?: DocumentSlotsRead) => {
    const own = documentSlotsKeys.tab(scopeKey, owner);
    if (tab) queryClient.setQueryData(own, tab);
    const ownHash = hashKey(own);
    return Promise.all([
      // Every other tab; this one too when the write returned nothing (delete).
      queryClient.invalidateQueries({
        queryKey: documentSlotsKeys.all(scopeKey),
        predicate: (query) => !tab || query.queryHash !== ownHash,
      }),
      queryClient.invalidateQueries({ queryKey: ["trucks", companyKey, "binders"] }),
      queryClient.invalidateQueries({ queryKey: ["trucks", companyKey, "overview"] }),
      queryClient.invalidateQueries({ queryKey: ["files", companyKey] }),
      queryClient.invalidateQueries({ queryKey: ["compliance", companyKey] }),
    ]);
  };
}

/**
 * Upload (`{truck|trailer|driver}:update`, multipart: `files`, `slot_code?`,
 * `issued_on?`, `expires_on?`, `folder_uuid?`, drivers also `version_of?` — add
 * a file to an existing version, no dates). With a slot the files become its
 * current version (the previous one goes to `versions`); no dates means the server reads them
 * from the file (`extraction: "pending"`), dates sent are kept as typed
 * (`manual`). Without a slot it goes to `folder_uuid` (one of the owner's
 * folders, not a slot's) or Other files. Carrier slot: 409. Returns the tab.
 */
export function useUploadDocumentMutation(owner: DocumentSlotsOwner) {
  const after = useAfterDocumentWrite(owner);
  return useMutation({
    mutationFn: (body: DocumentUploadBody) => api[owner.type].upload(owner.uuid, body),
    onSuccess: (tab) => after(tab),
  });
}

/**
 * Move one of the owner's files (on a truck, also the hooked-up trailer's for
 * a trailer slot) into a slot. Dates sent are kept as typed; with none sent
 * and none on record the server reads them (`extraction: "pending"`). Carrier
 * slot: 409. Returns the tab.
 */
export function useAssignDocumentMutation(owner: DocumentSlotsOwner) {
  const after = useAfterDocumentWrite(owner);
  return useMutation({
    mutationFn: ({ slotCode, body }: { slotCode: string; body: SlotAssign }) =>
      api[owner.type].assign(owner.uuid, slotCode, body),
    onSuccess: (tab) => after(tab),
  });
}

/** Delete a file for good: the File Manager's `DELETE /core/file-manager/files/{uuid}` (`file:delete`). */
export function useDeleteDocumentFileMutation(owner: DocumentSlotsOwner) {
  const after = useAfterDocumentWrite(owner);
  return useMutation({
    mutationFn: (fileUuid: string) => fileManagementDeleteFilePermanently(fileUuid),
    onSuccess: () => after(),
  });
}

/**
 * "Update dates": `PATCH …/{slot_code}/files/{file_uuid}` with the fields that
 * change (null clears one). The dates become `manual`; review is approved with
 * `compliance:update`, else pending. 422 when the file isn't in that slot.
 * Returns the tab.
 */
export function useUpdateDocumentDatesMutation(owner: DocumentSlotsOwner) {
  const after = useAfterDocumentWrite(owner);
  return useMutation({
    mutationFn: ({
      slotCode,
      fileUuid,
      dates,
    }: {
      slotCode: string;
      fileUuid: string;
      dates: SlotDates;
    }) => api[owner.type].updateDates(owner.uuid, slotCode, fileUuid, dates),
    onSuccess: (tab) => after(tab),
  });
}

/**
 * "Read again": rerun the date reading for a file. 409 when the dates were
 * typed by hand or a recent reading is still pending; 422 for a slot that
 * isn't read (title, signed roadside report). Returns the tab with
 * `extraction: "pending"`, so the query starts polling.
 */
export function useReadDocumentAgainMutation(owner: DocumentSlotsOwner) {
  const after = useAfterDocumentWrite(owner);
  return useMutation({
    mutationFn: ({ slotCode, fileUuid }: { slotCode: string; fileUuid: string }) =>
      api[owner.type].readAgain(owner.uuid, slotCode, fileUuid),
    onSuccess: (tab) => after(tab),
  });
}
