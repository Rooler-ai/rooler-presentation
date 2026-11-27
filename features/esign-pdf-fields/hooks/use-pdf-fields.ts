"use client";

import { useMutation, useQuery, useQueryClient, type Query } from "@tanstack/react-query";

import { esignKeys } from "@/entities/esign";
import type { QueryScope } from "@/shared/api/create-query-keys";
import {
  eSignGetFormPdf,
  eSignListFormFields,
  eSignReplaceFormPdf,
  eSignUpdateForm,
} from "@/shared/api/generated/e-sign/e-sign";
import { readBlobErrorBody } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import type { PdfPlacement } from "../lib/placement";
import { useScopeKey } from "@/shared/tenancy";

/** Under the form's detail key (`templates / forms / detail / {uuid}`), the PDF of one version. */
const formPdfKey = (scopeKey: QueryScope, formUuid: string, version: number) =>
  esignKeys.sub(scopeKey, "templates", "forms", "detail", formUuid, "pdf", version);

/** `["esign", cid, "templates", "forms", "detail", uuid, "pdf", version]` */
const isFormPdfQuery = (query: Query) =>
  query.queryKey[2] === "templates" &&
  query.queryKey[3] === "forms" &&
  query.queryKey[4] === "detail" &&
  query.queryKey[6] === "pdf";

/**
 * `GET /esign/forms/fields` — what can be placed (rooler / driver / carrier
 * groups). Off without `signature:read`.
 */
export function useEsignFormFieldsQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);

  return useQuery({
    queryKey: esignKeys.sub(scopeKey, "templates", "forms", "fields"),
    queryFn: () => eSignListFormFields(),
    enabled: Boolean(scopeKey) && canRead,
    staleTime: 5 * 60_000,
  });
}

/**
 * `GET /esign/forms/{uuid}/pdf` as a Blob — the imported PDF as uploaded. A
 * version's PDF never changes, so it is never stale; a new version is a new key
 * (the previous pages stay on screen meanwhile). Off without `signature:read`.
 */
export function useEsignFormPdfQuery(formUuid: string, version: number) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);

  return useQuery({
    queryKey: formPdfKey(scopeKey, formUuid, version),
    queryFn: async () => {
      try {
        return (await eSignGetFormPdf(formUuid, undefined, {
          responseType: "blob",
        })) as unknown as Blob;
      } catch (error) {
        // A blob error body hides the backend's `detail`; read it so the error shows it.
        await readBlobErrorBody(error);
        throw error;
      }
    },
    enabled: Boolean(scopeKey) && Boolean(formUuid) && canRead,
    staleTime: Infinity,
    // The previous version's pages stay while a new one loads — never another form's.
    placeholderData: (previous, query) => (query?.queryKey[5] === formUuid ? previous : undefined),
  });
}

/**
 * Writes on an imported PDF: save the placements (`PUT /esign/forms/{uuid}`)
 * and replace the PDF (`POST /esign/forms/{uuid}/pdf`). Both return
 * `{form, rebuilt_packages}` and refetch every e-sign query (`esignKeys.all`)
 * except the PDF blobs — a version's PDF doesn't change. Errors are the
 * caller's to show.
 */
export function usePdfFieldsMutations(formUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: esignKeys.all(scopeKey),
      predicate: (query) => !isFormPdfQuery(query),
    });

  const save = useMutation({
    mutationFn: (placements: PdfPlacement[]) => eSignUpdateForm(formUuid, { placements }),
    onSuccess: refresh,
  });

  const replacePdf = useMutation({
    mutationFn: (file: File) => eSignReplaceFormPdf(formUuid, { file }),
    onSuccess: refresh,
  });

  return { save, replacePdf };
}
