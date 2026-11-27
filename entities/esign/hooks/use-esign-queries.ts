"use client";

import { useQuery } from "@tanstack/react-query";

import { eSignEsignPackageStats, eSignEsignStatus } from "@/shared/api/generated/e-sign/e-sign";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { esignKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * `GET /esign/status` — the connection strip (connected, host, last webhook,
 * last error). Off without `signature:read`.
 */
export function useEsignStatus() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);

  return useQuery({
    queryKey: esignKeys.status(scopeKey),
    queryFn: () => eSignEsignStatus(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `GET /esign/packages/stats?owner_type=` — the four stat cards, "N open",
 * `by_status` (the status pills, all seven keys) and the tab counts
 * (`packages_total`, `documents_total`). Every owner when `ownerType` is
 * omitted. Off without `signature:read`.
 */
export function useEsignStats(ownerType?: string | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);

  return useQuery({
    queryKey: esignKeys.stats(scopeKey, ownerType),
    queryFn: () => eSignEsignPackageStats(ownerType ? { owner_type: ownerType } : undefined),
    enabled: Boolean(scopeKey) && canRead,
  });
}
