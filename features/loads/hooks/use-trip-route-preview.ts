"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import {
  getFuelNetworks,
  getRouteProviders,
  previewRoute,
  saveRoute,
  type RouteSaveRequest,
} from "../api/trip-route";
import { loadsKeys } from "../api/query-keys";
import { toFuelRequestFields, type RouteFuelInputs } from "../lib/route-fuel-inputs";

/** Surfaces the server's own refusal sentence (`detail`), not a guess at it. */
const apiMessage = getApiErrorMessage;

/** Mileage providers for the Routing page's dropdown — config rarely changes, cache long. */
export function useRouteProvidersQuery(enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: loadsKeys.routeProviders(scopeKey),
    queryFn: getRouteProviders,
    enabled: Boolean(enabled && scopeKey),
    staleTime: 30 * 60_000,
  });
}

/**
 * The fuel chains a plan can be limited to (`GET /fuel/networks`). The catalog
 * moves when stations are imported, not while a dispatcher plans a route. It is
 * the company's own catalog and starts empty — an empty answer means no fuel
 * stops were imported yet. Gated on `fuel_stop:read` (every built-in role has
 * it; a custom role without it would 403), so data stays undefined without it.
 */
export function useFuelNetworksQuery(enabled = true) {
  const scopeKey = useScopeKey();
  const canReadFuelStops = useCan(PERMISSIONS.FUEL_STOP_READ);
  return useQuery({
    queryKey: loadsKeys.fuelNetworks(scopeKey),
    queryFn: getFuelNetworks,
    enabled: Boolean(enabled && canReadFuelStops && scopeKey),
    staleTime: 30 * 60_000,
  });
}

interface RoutePreviewParams {
  tripUuid: string | null | undefined;
  /** null/undefined → backend uses the trip's saved provider, else company default. */
  provider: string | null;
  avoidTolls: boolean;
  maxAlternatives?: number;
  /**
   * The Fuel plan card. With `includeFuelPlan` a stop plan is priced for
   * **every** option, not just the primary one — the only way a shorter route
   * through pricier stations can be seen losing to a longer one through
   * cheaper stations. Deliberately more expensive on the backend (a corridor
   * query per option), so it stays opt-in per request.
   */
  fuel: RouteFuelInputs;
  enabled: boolean;
}

/**
 * Read-only route preview (`POST /trips/{uuid}/route-preview`). Keyed by
 * provider + no-tolls + the fuel inputs so any of them refetches the
 * alternatives.
 *
 * Previous data is kept across those refetches: toggling the fuel plan or
 * changing MPG is a re-price of routes the dispatcher is already reading, and
 * blanking the page back to a spinner loses their place in it.
 */
export function useRoutePreviewQuery({
  tripUuid,
  provider,
  avoidTolls,
  maxAlternatives = 3,
  fuel,
  enabled,
}: RoutePreviewParams) {
  const scopeKey = useScopeKey();
  const fuelFields = toFuelRequestFields(fuel);
  return useQuery({
    queryKey: loadsKeys.routePreview(
      scopeKey,
      tripUuid ?? "none",
      provider ?? "default",
      avoidTolls,
      fuelFields,
    ),
    queryFn: () =>
      previewRoute(tripUuid as string, {
        provider: provider ?? undefined,
        avoid_tolls: avoidTolls,
        max_alternatives: maxAlternatives,
        ...fuelFields,
      }),
    enabled: Boolean(enabled && scopeKey && tripUuid),
    placeholderData: keepPreviousData,
  });
}

/**
 * Persist the chosen route (`POST /trips/{uuid}/route-save`). Recomputes
 * deadhead + refreshes the pending payroll projection server-side, so refresh
 * the whole loads cache (detail, financials, trip-financials all live under the
 * `["loads", scopeKey]` root).
 *
 * Saving with `include_fuel_plan` also versions a `TripFuelStop` plan against
 * the route row just persisted — that save **is** the dispatcher's approval of
 * the plan, not a side effect of it. It is best-effort on the backend: a route
 * still saves when the fuel plan can't be computed, so success here does not by
 * itself prove a plan was stored.
 */
export function useRouteSaveMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ tripUuid, body }: { tripUuid: string; body: RouteSaveRequest }) =>
      saveRoute(tripUuid, body),
    onSuccess: async () => {
      const previews = loadsKeys.routePreviewAll(scopeKey);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: loadsKeys.all(scopeKey),
          predicate: (query) => query.queryKey[2] !== previews[2],
        }),
        /* Every preview's "Saved" mark and deadhead are stale now, but the
           Routing page leaves on success — re-pricing its options (a corridor
           query each with fuel on) would hold the Save button for seconds to
           produce a result nobody sees. Marked stale, refetched on next open. */
        queryClient.invalidateQueries({ queryKey: previews, refetchType: "none" }),
      ]);
      toast.success("Route saved");
    },
    onError: (error) => showErrorToast(apiMessage(error, "Failed to save the route")),
  });
}
