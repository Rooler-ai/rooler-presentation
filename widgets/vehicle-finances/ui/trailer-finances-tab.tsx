"use client";

import { isPoolAsset } from "@/shared/lib";

import {
  useTrailerDetailQuery,
  useTrailerFinanceQuery,
  useTrailerOwnershipQuery,
} from "@/features/trailers";

import { VehicleFinancesTab } from "./vehicle-finances-tab";

export type TrailerFinancesTabProps = {
  trailerUuid: string;
};

/**
 * The Finances tab bound to a trailer (Figma 2044:165030). Both records are
 * their own calls here — `TrailerRead` denormalizes neither — so the tab reads
 * `GET /trailers/{uuid}/ownership` and `GET /trailers/{uuid}/finance`.
 */
export function TrailerFinancesTab({ trailerUuid }: TrailerFinancesTabProps) {
  // Already in cache — the page fetched this trailer to render its header.
  const { data: trailer } = useTrailerDetailQuery(trailerUuid);
  const { data: ownership, isLoading: isOwnershipLoading } = useTrailerOwnershipQuery(trailerUuid);
  const { data: finance, isLoading: isFinanceLoading } = useTrailerFinanceQuery(trailerUuid);

  return (
    <VehicleFinancesTab
      ownerType="trailers"
      ownerUuid={trailerUuid}
      ownership={ownership}
      finance={finance}
      // All three queries gate the skeleton — otherwise the tab can flash
      // "not financed" / no-ownership state for a beat while they settle.
      isLoading={!trailer || isOwnershipLoading || isFinanceLoading}
      isPool={isPoolAsset(trailer)}
    />
  );
}
