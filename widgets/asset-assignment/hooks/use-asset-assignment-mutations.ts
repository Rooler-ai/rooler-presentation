"use client";

import { useQueryClient } from "@tanstack/react-query";

import { driversKeys, useDriverAssignmentMutations } from "@/features/drivers";
import { trailersKeys, useTrailerAssignmentMutations } from "@/features/trailers";
import { trucksKeys, useTruckAssignmentMutations } from "@/features/trucks";
import type {
  CompanySummary,
  DriverCompanyAssign,
  DriverCompanyTransfer,
  DriverCompanyUnassign,
} from "@/shared/api/generated/models";

import type { AssetKind } from "../model/asset-kind";

/** One assignment mutation, kind-agnostic: the driver's body is the widest of the three. */
export interface AssetAssignmentMutation<TBody> {
  mutateAsync: (variables: {
    uuid: string;
    data: TBody;
  }) => Promise<{ company?: CompanySummary | null }>;
  isPending: boolean;
}

export interface AssetAssignmentMutations {
  assign: AssetAssignmentMutation<DriverCompanyAssign>;
  unassign: AssetAssignmentMutation<DriverCompanyUnassign>;
  transfer: AssetAssignmentMutation<DriverCompanyTransfer>;
}

/**
 * The Assign / Unassign / Transfer mutations of one asset kind. All three
 * feature hooks run (hooks are unconditional; an idle `useMutation` costs
 * nothing) and the kind picks one set — the dialogs stay one component each.
 * Trucks and trailers share request shapes; a driver's bodies add the terms
 * and the offboarding reason.
 *
 * Each feature refreshes its own caches; the cross-feature fallout is here,
 * where the three meet: an unassign or transfer of a vehicle unseats its
 * drivers, and one of a driver clears their truck and trailer — the other
 * side's rows go stale too.
 */
export function useAssetAssignmentMutations(kind: AssetKind): AssetAssignmentMutations {
  const queryClient = useQueryClient();
  const truck = useTruckAssignmentMutations();
  const trailer = useTrailerAssignmentMutations();
  const driver = useDriverAssignmentMutations();
  const own = kind === "truck" ? truck : kind === "trailer" ? trailer : driver;

  const related =
    kind === "driver" ? [trucksKeys.root(), trailersKeys.root()] : [driversKeys.root()];
  const withSeatRefresh = <TBody>(
    mutation: AssetAssignmentMutation<TBody>,
  ): AssetAssignmentMutation<TBody> => ({
    isPending: mutation.isPending,
    mutateAsync: async (variables) => {
      const result = await mutation.mutateAsync(variables);
      for (const queryKey of related) void queryClient.invalidateQueries({ queryKey });
      return result;
    },
  });

  return {
    assign: own.assign,
    unassign: withSeatRefresh<DriverCompanyUnassign>(own.unassign),
    transfer: withSeatRefresh<DriverCompanyTransfer>(own.transfer),
  };
}
