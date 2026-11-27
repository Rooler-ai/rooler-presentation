"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { esignKeys } from "@/entities/esign";
import {
  eSignCreateForm,
  eSignCreatePackage,
  eSignDeleteForm,
  eSignImportForm,
  eSignListEsignTemplates,
  eSignListForms,
  eSignSendEsign,
  eSignSetUpStarters,
  eSignSyncEsignTemplate,
  eSignUpdatePackage,
} from "@/shared/api/generated/e-sign/e-sign";
import type {
  BodyESignImportForm,
  EsignFormCreate,
  EsignPackageBuild,
  EsignSend,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import type { QueryScope } from "@/shared/api/create-query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * The documents list lives under the `templates` root with a `forms` sub:
 *   list   → ["esign", cid, "templates", "forms", "list"]
 *   detail → ["esign", cid, "templates", "forms", "detail", formUuid] (the editor's read)
 * Every write here invalidates `esignKeys.all(cid)`.
 */
export const esignFormKeys = {
  list: (scopeKey: QueryScope) => esignKeys.sub(scopeKey, "templates", "forms", "list"),
  detail: (scopeKey: QueryScope, formUuid: string) =>
    esignKeys.sub(scopeKey, "templates", "forms", "detail", formUuid),
};

/** `GET /esign/templates` — every package (built or mapped). */
export function useEsignTemplatesQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  return useQuery({
    queryKey: esignKeys.list(scopeKey, "templates", {}),
    queryFn: () => eSignListEsignTemplates(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** `GET /esign/forms` — every document (typed, imported, IRS). */
export function useEsignFormsQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  return useQuery({
    queryKey: esignFormKeys.list(scopeKey),
    queryFn: () => eSignListForms(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** Invalidate the whole section after a write (realtime is off for these). */
function useInvalidateEsign() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: esignKeys.all(scopeKey) });
}

/** `POST /esign/forms` — a typed document. */
export function useCreateEsignFormMutation() {
  const invalidate = useInvalidateEsign();
  return useMutation({
    mutationFn: (body: EsignFormCreate) => eSignCreateForm(body),
    onSuccess: () => invalidate(),
  });
}

/** `POST /esign/forms/import` — the company's own PDF (multipart). */
export function useImportEsignFormMutation() {
  const invalidate = useInvalidateEsign();
  return useMutation({
    mutationFn: (body: BodyESignImportForm) => eSignImportForm(body),
    onSuccess: () => invalidate(),
  });
}

/** `DELETE /esign/forms/{uuid}` — 409 while it is in an active package. */
export function useDeleteEsignFormMutation() {
  const invalidate = useInvalidateEsign();
  return useMutation({
    mutationFn: (formUuid: string) => eSignDeleteForm(formUuid),
    onSuccess: () => invalidate(),
  });
}

/** `POST /esign/templates/packages` (no uuid) or `PUT /esign/templates/{uuid}/package`. */
export function useSaveEsignPackageMutation() {
  const invalidate = useInvalidateEsign();
  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string | null; body: EsignPackageBuild }) =>
      uuid ? eSignUpdatePackage(uuid, body) : eSignCreatePackage(body),
    onSuccess: () => invalidate(),
  });
}

/**
 * `POST /esign/send` — the checked documents or a package to a driver, a
 * candidate or a bare email (BAC-511). The section's refetch takes the
 * Submitted lists with it (same `esign` root), so the new package shows there.
 */
export function useEsignSendMutation() {
  const invalidate = useInvalidateEsign();
  return useMutation({
    mutationFn: (body: EsignSend) => eSignSendEsign(body),
    onSuccess: () => invalidate(),
  });
}

/** `POST /esign/templates/starter` — Rooler's starter documents and packages (safe to repeat). */
export function useSetUpEsignStartersMutation() {
  const invalidate = useInvalidateEsign();
  return useMutation({
    mutationFn: () => eSignSetUpStarters(),
    onSettled: () => invalidate(),
  });
}

/** `POST /esign/templates/{uuid}/sync` — re-read a hand-mapped template from Documenso. */
export function useSyncEsignTemplateMutation() {
  const invalidate = useInvalidateEsign();
  return useMutation({
    mutationFn: (uuid: string) => eSignSyncEsignTemplate(uuid),
    onSettled: () => invalidate(),
  });
}
