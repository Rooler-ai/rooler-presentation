"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import type { MapStatus } from "@/shared/api/generated/models";

import type { FuelEconomyPeriod, MpgSource } from "../model/fuel-economy";
import {
  GAP_PARAM,
  LOW_DEF_PARAM,
  LOW_FUEL_PARAM,
  PERIOD_PARAM,
  SOURCE_PARAM,
  STATUS_PARAM,
  resolveGapOnly,
  resolveLowDefOnly,
  resolveLowFuelOnly,
  resolvePeriod,
  resolveSource,
  resolveStatus,
  withParams,
} from "../model/url-state";
import { DEFAULT_PERIOD } from "../model/fuel-economy";

/**
 * The board's filters in the URL (`model/url-state.ts` has the contract), so a
 * filtered board survives a reload and travels in a link. Changes replace the
 * entry: Back leaves the page rather than stepping through filters.
 */
export function useFuelEconomyUrl() {
  // The path already carries the organization, and the query string the
  // company selection — both are kept as they are.
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  const setParams = useCallback(
    (changes: Record<string, string | null>) => {
      const query = withParams(search, changes);
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, search],
  );

  return {
    period: resolvePeriod(searchParams),
    status: resolveStatus(searchParams),
    source: resolveSource(searchParams),
    gapOnly: resolveGapOnly(searchParams),
    lowFuelOnly: resolveLowFuelOnly(searchParams),
    lowDefOnly: resolveLowDefOnly(searchParams),
    setPeriod: useCallback(
      (next: FuelEconomyPeriod) =>
        setParams({ [PERIOD_PARAM]: next === DEFAULT_PERIOD ? null : next }),
      [setParams],
    ),
    setStatus: useCallback(
      (next: MapStatus | null) => setParams({ [STATUS_PARAM]: next }),
      [setParams],
    ),
    setGapOnly: useCallback(
      (next: boolean) => setParams({ [GAP_PARAM]: next ? "1" : null }),
      [setParams],
    ),
    setLowFuelOnly: useCallback(
      (next: boolean) => setParams({ [LOW_FUEL_PARAM]: next ? "1" : null }),
      [setParams],
    ),
    setLowDefOnly: useCallback(
      (next: boolean) => setParams({ [LOW_DEF_PARAM]: next ? "1" : null }),
      [setParams],
    ),
    setSource: useCallback(
      (next: MpgSource | null) => setParams({ [SOURCE_PARAM]: next }),
      [setParams],
    ),
  };
}
