"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { esignKeys } from "@/entities/esign";
import {
  eSignGetForm,
  eSignListFormFields,
  eSignUpdateForm,
} from "@/shared/api/generated/e-sign/e-sign";
import type { EsignFormUpdate } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { esignFormKeys } from "../api/form-keys";
import { fetchEsignFormPdf, fetchEsignFormPreview } from "../api/form-pdf";
import { useScopeKey } from "@/shared/tenancy";

/** `GET /esign/forms/{uuid}` — one document with its text (typed) or placements (pdf). */
export function useEsignFormQuery(formUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  return useQuery({
    queryKey: esignFormKeys.detail(scopeKey, formUuid ?? ""),
    queryFn: () => eSignGetForm(formUuid as string),
    enabled: Boolean(scopeKey && formUuid) && canRead,
  });
}

/** `GET /esign/forms/{uuid}/pdf` — the saved document, each field's label in its box. */
export function useEsignFormPdfQuery(formUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  return useQuery({
    queryKey: esignFormKeys.pdf(scopeKey, formUuid ?? ""),
    queryFn: ({ signal }) => fetchEsignFormPdf(formUuid as string, signal),
    enabled: Boolean(scopeKey && formUuid) && canRead,
    staleTime: 5 * 60 * 1000,
  });
}

/** `GET /esign/forms/fields` — the Insert menu (rooler / driver / carrier). */
export function useEsignFormFieldsQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  return useQuery({
    queryKey: esignFormKeys.fields(scopeKey),
    queryFn: () => eSignListFormFields(),
    enabled: Boolean(scopeKey) && canRead,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * `POST /esign/forms/preview` for the (already debounced) unsaved text. The
 * previous PDF stays up while the next one renders; a superseded request is
 * aborted through the query's signal.
 */
export function useEsignFormPreview(body: { name: string; content_html: string } | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  return useQuery({
    queryKey: esignFormKeys.preview(scopeKey, body),
    queryFn: ({ signal }) => fetchEsignFormPreview(body!, signal),
    enabled: Boolean(scopeKey && body?.name && body.content_html) && canRead,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    gcTime: 60 * 1000,
    retry: false,
  });
}

/**
 * `PUT /esign/forms/{uuid}` → `{form, rebuilt_packages}`. The caller decides
 * what the user sees (a 422 is shown inline, as sent). On success the detail is
 * replaced with the saved form and every e-sign query refetches (the document's
 * packages were rebuilt).
 */
export function useSaveEsignFormMutation(formUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: EsignFormUpdate) => eSignUpdateForm(formUuid, body),
    onSuccess: (saved) => {
      queryClient.setQueryData(esignFormKeys.detail(scopeKey, formUuid), saved.form);
      void queryClient.invalidateQueries({ queryKey: esignKeys.all(scopeKey) });
    },
  });
}
