"use client";

import { useQuery } from "@tanstack/react-query";

import { esignKeys } from "@/entities/esign";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import {
  eSignEsignPackagesQueryConfig,
  eSignGetEsignPackage,
  eSignListEsignPackages,
} from "@/shared/api/generated/e-sign/e-sign";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useQueryConfig } from "@/shared/ui/query-filters";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";

const PAGE_SIZE = 25;

export interface EsignPackagesParams {
  /** Querykit `filters` JSON (the status pill). */
  filters?: string;
  /** Querykit `search` (title, sent-to email, envelope id). */
  search?: string;
}

/**
 * `GET /esign/packages` — every package of the company, paged, in the
 * server's default order (open first, then last activity). No `sort` is sent.
 * Off without `signature:read`.
 */
export function useEsignPackages({ filters, search }: EsignPackagesParams) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  const params = { filters: filters ?? null, search: search || null };

  return useInfiniteListQuery({
    queryKey: esignKeys.list(scopeKey, "packages", { ...params, _infinite: true }),
    queryFn: (page) => eSignListEsignPackages({ ...params, page, limit: PAGE_SIZE }),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `GET /esign/packages/query-config` — whether the list takes the `status`
 * filter and a `search`. Static per endpoint, cached for good.
 */
export function useEsignPackagesQueryConfig() {
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  return useQueryConfig("esign-packages", () => eSignEsignPackagesQueryConfig(), {
    enabled: canRead,
  });
}

/**
 * `GET /esign/packages/{uuid}` — one package as a board row, for a link that
 * opens it (`/esign?package={uuid}`, e.g. from the Documents tab). The read
 * stays one company: `companyUuid` (the link's `package_company`) pins it
 * under several selected companies. Off without `signature:read` or a uuid.
 */
export function useEsignPackage(packageUuid: string | null, companyUuid?: string | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);

  return useQuery({
    queryKey: esignKeys.sub(scopeKey, "packages", "detail", packageUuid ?? "", companyUuid ?? null),
    queryFn: () => eSignGetEsignPackage(packageUuid ?? "", companyRequestOptions(companyUuid)),
    enabled: Boolean(scopeKey) && Boolean(packageUuid) && canRead,
  });
}
