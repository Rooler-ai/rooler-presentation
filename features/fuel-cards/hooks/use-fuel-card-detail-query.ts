"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fuelCardsAssignments, fuelCardsGet } from "@/shared/api/generated/fuel-cards/fuel-cards";
import type { FuelCardAssignmentRead } from "@/shared/api/generated/models";

import { fuelCardKeys } from "../api/query-keys";

/** Single card for the detail drawer; disabled until a row is selected. */
export const useFuelCardDetailQuery = (cardUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: fuelCardKeys.detail(scopeKey, cardUuid ?? ""),
    queryFn: () => fuelCardsGet(cardUuid as string),
    enabled: Boolean(scopeKey && cardUuid),
  });
};

/** Which end of the assignment the caller is holding. */
export type FuelCardAssignmentScope = { by: "card" | "driver" | "truck"; uuid: string | null };

const SCOPE_FILTER_FIELD: Record<FuelCardAssignmentScope["by"], string> = {
  card: "card.uuid",
  driver: "driver.uuid",
  truck: "truck.uuid",
};

/**
 * Assignment history, newest first; `valid_to: null` is the standing one.
 *
 * One filterable list (`GET /fuel/cards/assignments`) answers this from either
 * end — every holder of one card, or every card one driver or truck has held —
 * which is why `card` rides along on every row even when the caller already
 * knows it.
 *
 * A card changes hands a handful of times, so one page of 100 is the whole
 * history in practice; `total` says so when it is not.
 */
export const useFuelCardAssignmentsQuery = (scope: FuelCardAssignmentScope) => {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: fuelCardKeys.assignments(scopeKey, scope.by, scope.uuid ?? ""),
    queryFn: () =>
      fuelCardsAssignments({
        filters: JSON.stringify({ [SCOPE_FILTER_FIELD[scope.by]]: { $eq: scope.uuid } }),
        limit: 100,
      }),
    enabled: Boolean(scopeKey && scope.uuid),
  });

  const rows: FuelCardAssignmentRead[] = query.data?.items ?? [];
  return { ...query, rows, total: query.data?.meta?.total ?? rows.length };
};
