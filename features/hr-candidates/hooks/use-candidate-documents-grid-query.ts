"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { hrHiringCasesGetCaseDocumentsGrid } from "@/shared/api/generated/hr-hiring-cases/hr-hiring-cases";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

/**
 * The candidate's driver qualification file — one tile per required document
 * with what is on file (Documents tab): `GET /hr/hiring-cases/{uuid}/documents`
 * → `DocumentsGridRead`.
 *
 * A hiring case is the candidate row itself, so the candidate's uuid is the
 * case uuid. Off without `hiring_document:read`, so a recruiter without it
 * gets no grid rather than a 403 toast.
 */
export function useCandidateDocumentsGridQuery(uuid: string | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_DOCUMENT_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.documentsGrid(scopeKey, uuid ?? ""),
    queryFn: () => hrHiringCasesGetCaseDocumentsGrid(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead,
  });
}
