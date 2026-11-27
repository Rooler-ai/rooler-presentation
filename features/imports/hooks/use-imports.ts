"use client";

import { useMutation, useQuery } from "@tanstack/react-query";

import { apiClient } from "@/shared/api/client";
import {
  importsCommit,
  importsCommitAsync,
  importsPreview,
  importsSchema,
} from "@/shared/api/generated/imports/imports";
import type { ImportKind } from "@/shared/api/generated/models";
import { companyUuidToSend, useSingleCompanyId } from "@/shared/tenancy";

import { importsKeys } from "../api/query-keys";

/** Expected columns + providers of one import kind. Fetched while the dialog is open. */
export function useImportSchemaQuery(kind: ImportKind | null) {
  return useQuery({
    queryKey: importsKeys.schema(kind ?? "none"),
    queryFn: () => importsSchema(kind!),
    enabled: kind !== null,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Upload the sheet — parses headers and auto-matches columns, writes nothing.
 * The run belongs to ONE company from here on (commit writes into it), so
 * `companyUuid` is the wizard's target; it is sent for every kind when it is
 * not the page's one company (`singleCompanyId`) — required under several.
 */
export function useImportPreviewMutation() {
  const singleCompanyId = useSingleCompanyId();
  return useMutation({
    mutationFn: ({
      kind,
      file,
      provider,
      companyUuid,
    }: {
      kind: ImportKind;
      file: File;
      provider?: string;
      companyUuid?: string | null;
    }) =>
      importsPreview(kind, {
        file,
        provider: provider || undefined,
        company_uuid: companyUuidToSend(companyUuid, singleCompanyId),
      }),
  });
}

/**
 * Commit the previewed run with the operator's final mapping. The file itself
 * is NOT re-sent — the server keeps it from preview (BAC-286).
 */
export function useImportCommitMutation() {
  return useMutation({
    mutationFn: ({
      kind,
      runUuid,
      columnMapping,
    }: {
      kind: ImportKind;
      runUuid: string;
      columnMapping: Record<string, string>;
    }) => importsCommit(kind, runUuid, { column_mapping: JSON.stringify(columnMapping) }),
  });
}

/**
 * Background variant for big sheets: the server accepts immediately and
 * processes the stored file off-request; progress arrives over the run's SSE
 * stream (see `useImportRunStream`).
 */
export function useImportCommitAsyncMutation() {
  return useMutation({
    mutationFn: ({
      kind,
      runUuid,
      columnMapping,
    }: {
      kind: ImportKind;
      runUuid: string;
      columnMapping: Record<string, string>;
    }) => importsCommitAsync(kind, runUuid, { column_mapping: JSON.stringify(columnMapping) }),
  });
}

/** Raw SSE URL of a run's progress stream — same base-URL recipe as the export stream. */
export function getImportStreamUrl(runUuid: string): string {
  const baseUrl = apiClient.defaults.baseURL || "";
  const cleanBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return `${cleanBaseUrl}imports/runs/${runUuid}/stream`;
}
