"use client";

import { useMemo } from "react";

import {
  buildClaimBalanceKpis,
  ClaimsTable,
  useVehicleClaimsBalanceQuery,
} from "@/features/claims";
import { DetailPageSection } from "@/shared/ui/detail";

import { VehicleClaimsKpis } from "./vehicle-claims-kpis";

export type VehicleClaimsTabProps = {
  /** Which vehicle seat of the claim to scope by. */
  vehicle: "truck" | "trailer";
  vehicleUuid: string;
};

/**
 * Claims tab of a vehicle detail page (Figma 2020:161948 for trucks,
 * 2044:167188 for trailers — the same frame): the Balance / Closed / Open money
 * strip over this vehicle's claims — one titled section with a bare table, no
 * search, no filters, no create button, as in the design. Row-level actions
 * stay.
 *
 * The table reuses the list already built for the Safety section rather than a
 * per-vehicle copy. The strip reads the server's claims-balance snapshot
 * (`/analytics/vehicle-claims-balance`), which takes the vehicle type, rather
 * than summing the table's rows — so its figures hold even if the table's drain
 * ever caps out.
 *
 * The design draws the table with the Accounting tab's columns (Settlement /
 * Pay period / Gross / Deduct / Net) — placeholder content carried over from
 * the frame it was copied from. Claims keep their own columns.
 */
export function VehicleClaimsTab({ vehicle, vehicleUuid }: VehicleClaimsTabProps) {
  const { data: balance, isLoading } = useVehicleClaimsBalanceQuery(vehicle, vehicleUuid);

  const stats = useMemo(() => buildClaimBalanceKpis(balance ?? null), [balance]);

  return (
    // 4px gaps of page background between the white sections — the band under
    // the page's tab strip (Figma 2044:168622).
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary">
      <VehicleClaimsKpis stats={stats} isLoading={isLoading} />

      {/* The card runs to the bottom of the page, but the table inside it is
          only as tall as its rows (Figma 2044:168651) — hence `autoHeight`.
          `flex-1` fills the leftover height; `h-auto` drops the section's own
          `h-full` and the absent `min-h-0` keeps the default `min-height: auto`,
          so a long list grows the card and scrolls the tab instead of
          spilling out of it. */}
      <DetailPageSection title="Claims" className="h-auto flex-1">
        <ClaimsTable
          truckUuid={vehicle === "truck" ? vehicleUuid : undefined}
          trailerUuid={vehicle === "trailer" ? vehicleUuid : undefined}
          hideToolbar
          autoHeight
        />
      </DetailPageSection>
    </div>
  );
}
