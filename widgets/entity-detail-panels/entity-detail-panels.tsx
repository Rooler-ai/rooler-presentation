"use client";

import { useCallback, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { useDriversRealtime } from "@/features/drivers";
import { LOAD_DETAIL_INFO_TAB, LOAD_DETAIL_TAB_PARAM } from "@/shared/lib";
import { useScopeKey } from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui";

/**
 * Legacy entity-drawer forwarder. Every entity drawer has graduated to a full
 * detail page — the trailer, last of them, included — so this widget renders
 * no UI any more. It stays mounted for one reason: a leftover
 * `?driver=` / `?truck=` / `?trailer=` / `?claim=` / `?broker=` / `?vendor=` /
 * `?ar_batch_load=` link (bookmark, old chat message) forwards to the
 * entity's page instead of dying silently.
 */
export const EntityDetailPanels = () => {
  const scopeKey = useScopeKey();
  useDriversRealtime(scopeKey);

  const searchParams = useSearchParams();
  // Scoped: every forward keeps the organization and the company selection.
  const router = useScopedRouter();
  const pathname = usePathname();

  const pushQuery = useCallback(
    (mutate: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      mutate(params);
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [searchParams, router, pathname],
  );

  const truckLegacyParam = searchParams.get("truck");
  const trailerLegacyParam = searchParams.get("trailer");
  const driverLegacyParam = searchParams.get("driver");
  const brokerLegacyParam = searchParams.get("broker");
  const claimLegacyParam = searchParams.get("claim");
  const vendorLegacyParam = searchParams.get("vendor");
  const arBatchUuid = searchParams.get("ar_batch");
  const arBatchLoadUuid = searchParams.get("ar_batch_load");

  useEffect(() => {
    if (!driverLegacyParam) return;
    router.replace(`/hr/drivers/${driverLegacyParam}`);
  }, [driverLegacyParam, router]);

  useEffect(() => {
    if (!truckLegacyParam) return;
    router.replace(`/fleet/trucks/${truckLegacyParam}`);
  }, [truckLegacyParam, router]);

  useEffect(() => {
    if (!trailerLegacyParam) return;
    router.replace(`/fleet/trailers/${trailerLegacyParam}`);
  }, [trailerLegacyParam, router]);

  useEffect(() => {
    if (!claimLegacyParam) return;
    router.replace(`/safety/claims/${claimLegacyParam}`);
  }, [claimLegacyParam, router]);

  useEffect(() => {
    if (!brokerLegacyParam) return;
    router.replace(`/customers/brokers/${brokerLegacyParam}`);
  }, [brokerLegacyParam, router]);

  useEffect(() => {
    if (!vendorLegacyParam) return;
    router.replace(`/customers/vendors/${vendorLegacyParam}`);
  }, [vendorLegacyParam, router]);

  // The invoice line has no page of its own any more — it is the load's
  // Invoice tab, which `ar_batch_load` (a LOAD uuid) addresses on its own. A
  // lone `?ar_batch=` still points at nothing, so it is dropped rather than
  // forwarded to a 404.
  useEffect(() => {
    if (!arBatchUuid && !arBatchLoadUuid) return;
    if (arBatchLoadUuid) {
      router.replace(`/loads/${arBatchLoadUuid}?${LOAD_DETAIL_TAB_PARAM}=${LOAD_DETAIL_INFO_TAB}`);
      return;
    }
    pushQuery((p) => {
      p.delete("ar_batch");
      p.delete("ar_batch_load");
    });
  }, [arBatchUuid, arBatchLoadUuid, router, pushQuery]);

  return null;
};
