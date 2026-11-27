"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { assetLedgerKeys } from "@/features/accounting/asset-ledger";
import { trailersKeys } from "@/features/trailers";
import { trucksKeys } from "@/features/trucks";
import type {
  VehicleFinanceCreate,
  VehicleFinanceUpdate,
  VehicleOwnershipCreate,
  VehicleOwnershipUpdate,
} from "@/shared/api/generated/models";
import {
  vehicleOwnershipFinanceCreateTrailerFinance,
  vehicleOwnershipFinanceCreateTrailerOwnership,
  vehicleOwnershipFinanceCreateTruckFinance,
  vehicleOwnershipFinanceCreateTruckOwnership,
  vehicleOwnershipFinanceDeleteFinance,
  vehicleOwnershipFinanceGenerateFinancePaymentsRoute,
  vehicleOwnershipFinanceUpdateFinance,
  vehicleOwnershipFinanceUpdateOwnership,
} from "@/shared/api/generated/vehicle-ownership-finance/vehicle-ownership-finance";

import { vehicleFinanceScheduleKeys } from "../model/keys";
import type { FinanceVehicleKind } from "./use-vehicle-recurring-charges-query";

/**
 * `trucksKeys.detail(scopeKey, uuid)` / `trailersKeys.detail(scopeKey, uuid)`
 * is the shared prefix of the vehicle's own detail query and its "ownership"
 * / "finance" sub-queries (see `use-truck-finance-query.ts` /
 * `use-trailer-finance-query.ts`) — invalidating it refetches all of them in
 * one call. Also drops the asset ledger: creating, patching, or clearing a
 * finance record changes the vehicle's liability figure there, and creating
 * or patching one regenerates its pending payment schedule too, so the
 * schedule itself picks up the new/changed `finance_uuid` once the vehicle
 * query it's keyed off of refetches.
 */
function useInvalidateVehicleFinancing(vehicle: FinanceVehicleKind, vehicleUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => {
    const detailKey =
      vehicle === "truck"
        ? trucksKeys.detail(scopeKey, vehicleUuid)
        : trailersKeys.detail(scopeKey, vehicleUuid);
    void queryClient.invalidateQueries({ queryKey: detailKey });
    void queryClient.invalidateQueries({ queryKey: assetLedgerKeys.all(scopeKey) });
  };
}

/** Records who holds title — required before a finance record can exist. */
export function useCreateOwnershipMutation(vehicle: FinanceVehicleKind, vehicleUuid: string) {
  const invalidate = useInvalidateVehicleFinancing(vehicle, vehicleUuid);

  return useMutation({
    mutationFn: (data: VehicleOwnershipCreate) =>
      vehicle === "truck"
        ? vehicleOwnershipFinanceCreateTruckOwnership(vehicleUuid, data)
        : vehicleOwnershipFinanceCreateTrailerOwnership(vehicleUuid, data),
    onSuccess: invalidate,
  });
}

export function useUpdateOwnershipMutation(vehicle: FinanceVehicleKind, vehicleUuid: string) {
  const invalidate = useInvalidateVehicleFinancing(vehicle, vehicleUuid);

  return useMutation({
    mutationFn: ({
      ownershipUuid,
      data,
    }: {
      ownershipUuid: string;
      data: VehicleOwnershipUpdate;
    }) => vehicleOwnershipFinanceUpdateOwnership(ownershipUuid, data),
    onSuccess: invalidate,
  });
}

/** Records how the vehicle is being paid for — loan / lease / rental terms. */
export function useCreateFinanceMutation(vehicle: FinanceVehicleKind, vehicleUuid: string) {
  const invalidate = useInvalidateVehicleFinancing(vehicle, vehicleUuid);

  return useMutation({
    mutationFn: (data: VehicleFinanceCreate) =>
      vehicle === "truck"
        ? vehicleOwnershipFinanceCreateTruckFinance(vehicleUuid, data)
        : vehicleOwnershipFinanceCreateTrailerFinance(vehicleUuid, data),
    onSuccess: invalidate,
  });
}

export function useUpdateFinanceMutation(vehicle: FinanceVehicleKind, vehicleUuid: string) {
  const invalidate = useInvalidateVehicleFinancing(vehicle, vehicleUuid);

  return useMutation({
    mutationFn: ({ financeUuid, data }: { financeUuid: string; data: VehicleFinanceUpdate }) =>
      vehicleOwnershipFinanceUpdateFinance(financeUuid, data),
    onSuccess: invalidate,
  });
}

/** Clears the finance record — this is how a vehicle becomes "not financed" again. */
export function useDeleteFinanceMutation(vehicle: FinanceVehicleKind, vehicleUuid: string) {
  const invalidate = useInvalidateVehicleFinancing(vehicle, vehicleUuid);

  return useMutation({
    mutationFn: (financeUuid: string) => vehicleOwnershipFinanceDeleteFinance(financeUuid),
    onSuccess: invalidate,
  });
}

/**
 * Rebuilds the pending schedule from the finance record's current terms.
 * Its own docstring calls this "normally unnecessary — creating or patching a
 * finance record already does this," but that isn't reliably true in
 * practice, so the edit-financing dialog calls it explicitly after every
 * create/update rather than trusting the record write to have done it.
 * Documented safe to call repeatedly — only pending rows are rebuilt.
 */
export function useGenerateFinancePaymentsMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (financeUuid: string) =>
      vehicleOwnershipFinanceGenerateFinancePaymentsRoute(financeUuid),
    onSuccess: (_payments, financeUuid) => {
      void queryClient.invalidateQueries({
        queryKey: vehicleFinanceScheduleKeys.schedule(scopeKey, financeUuid),
      });
      void queryClient.invalidateQueries({ queryKey: assetLedgerKeys.all(scopeKey) });
    },
  });
}
