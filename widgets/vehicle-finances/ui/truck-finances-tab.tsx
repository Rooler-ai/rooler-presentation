"use client";

import { isPoolAsset } from "@/shared/lib";

import { useTruckDetailQuery, useTruckFinanceQuery } from "@/features/trucks";

import { VehicleFinancesTab } from "./vehicle-finances-tab";

export type TruckFinancesTabProps = {
  truckUuid: string;
};

/**
 * The Finances tab bound to a truck: its ownership rides on `TruckRead`
 * (BAC-307 denormalized it), the financing terms come from
 * `GET /trucks/{uuid}/finance`.
 */
export function TruckFinancesTab({ truckUuid }: TruckFinancesTabProps) {
  // Already in cache — the page fetched this truck to render its header.
  const { data: truck } = useTruckDetailQuery(truckUuid);
  const { data: finance, isLoading: isFinanceLoading } = useTruckFinanceQuery(truckUuid);

  return (
    <VehicleFinancesTab
      ownerType="trucks"
      ownerUuid={truckUuid}
      ownership={truck?.ownership}
      finance={finance}
      // Both queries gate the skeleton — otherwise a truck that resolves
      // before its finance record flashes "not financed" for a beat.
      isLoading={!truck || isFinanceLoading}
      isPool={isPoolAsset(truck)}
    />
  );
}
