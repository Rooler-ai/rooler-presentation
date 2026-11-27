"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  esignKeys,
  remindEsignPackage,
  syncEsignPackage,
  voidEsignPackage,
  type EsignActionRoute,
} from "@/entities/esign";
import {
  eSignListDriverPackages,
  eSignListEsignTemplates,
  eSignSendToDriver,
} from "@/shared/api/generated/e-sign/e-sign";
import { hrHiringSignaturesListCountersigners as listCountersigners } from "@/shared/api/generated/hr-hiring-signatures/hr-hiring-signatures";
import type { EsignDriverSend } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";

/** The driver's packages fit one page; the route clamps above 200. */
const PAGE_LIMIT = 200;

/**
 * `GET /esign/drivers/{uuid}/packages` — the driver's packages (sent after
 * hire), open first. Driver-owned packages publish no realtime signal, so this
 * also refetches when the window regains focus (off app-wide). Off without
 * `signature:read`.
 */
export function useDriverEsignPackagesQuery(driverUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);

  return useQuery({
    queryKey: esignKeys.list(scopeKey, "driverPackages", { driverUuid }),
    queryFn: () => eSignListDriverPackages(driverUuid, { limit: PAGE_LIMIT }),
    select: (page) => page.items ?? [],
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && canRead,
    refetchOnWindowFocus: "always",
  });
}

/**
 * `GET /esign/templates?document=` — a company's templates, narrowed to
 * those with a document whose name or key contains `document`. Templates are
 * one company's: `companyUuid` (the driver's) pins the read under several
 * selected companies. Pass `enabled` only while the dialog is open. Off
 * without `signature:read`.
 */
export function useEsignTemplatesQuery(
  document: string,
  enabled: boolean,
  companyUuid?: string | null,
) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  const term = document.trim();

  return useQuery({
    queryKey: esignKeys.list(scopeKey, "templates", {
      document: term,
      companyUuid: companyUuid ?? null,
    }),
    queryFn: () =>
      eSignListEsignTemplates(
        term ? { document: term } : undefined,
        companyRequestOptions(companyUuid),
      ),
    enabled: Boolean(scopeKey) && canRead && enabled,
  });
}

/**
 * `GET /hr/hiring/signature-countersigners` — the active members whose role
 * holds `signature:countersign` and who have an email: who may countersign a
 * lease for the carrier. Pass `enabled` only while the picker shows. Off
 * without `signature:send`.
 */
export function useEsignCountersignersQuery(enabled: boolean) {
  const scopeKey = useScopeKey();
  const canSend = useCan(PERMISSIONS.SIGNATURE_SEND);

  return useQuery({
    queryKey: esignKeys.root(scopeKey, "countersigners"),
    queryFn: () => listCountersigners(),
    enabled: Boolean(scopeKey) && canSend && enabled,
  });
}

/**
 * Writes on a driver's packages: send (`POST /esign/drivers/{uuid}/packages`,
 * which the backend lands in the driver's company) and the module's remind /
 * sync / void, pinned to `companyUuid` (the driver's company) under several
 * selected companies. Each refetches every e-sign query (`esignKeys.all`) —
 * the list, the section's counts — since nothing else will. Errors are the
 * caller's to show (`showApiErrorToast`).
 */
export function useDriverEsignMutations(driverUuid: string, companyUuid?: string | null) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: esignKeys.all(scopeKey) });

  const send = useMutation({
    mutationFn: (body: EsignDriverSend) => eSignSendToDriver(driverUuid, body),
    onSuccess: refresh,
  });

  const remind = useMutation({
    mutationFn: ({ route, packageUuid }: { route: EsignActionRoute; packageUuid: string }) =>
      remindEsignPackage(route, packageUuid, companyUuid),
    onSuccess: refresh,
  });

  const sync = useMutation({
    mutationFn: (packageUuid: string) => syncEsignPackage(packageUuid, companyUuid),
    onSuccess: refresh,
  });

  const voidPackage = useMutation({
    mutationFn: ({ route, packageUuid }: { route: EsignActionRoute; packageUuid: string }) =>
      voidEsignPackage(route, packageUuid, null, companyUuid),
    onSuccess: refresh,
  });

  return { send, remind, sync, voidPackage };
}
