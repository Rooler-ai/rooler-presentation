"use client";

import { useMemo } from "react";

import { buildClaimKpis, ClaimsTable, useDriverClaimsQuery } from "@/features/claims";
import { InspectionsTable, useDriverInspectionsQuery } from "@/features/inspection";
import { ChargeBackItemsSection } from "@/features/safety-driver-charge-backs";
import { SOP_LIBRARY_ENABLED } from "@/shared/config/feature-flags";
import { DetailPageSection } from "@/shared/ui/detail";
import { ReportingBoundary } from "@/shared/ui/error-boundary";

import { buildSafetyKpis } from "../model/safety-kpis";
import { DriverPoliciesSection } from "./driver-policies-section";
import { DriverSafetyKpis } from "./driver-safety-kpis";

export type DriverSafetyTabProps = {
  driverUuid: string;
};

/**
 * Safety tab of the driver detail page (Figma 1578:116503): the claims/inspection
 * KPI strip over the driver's claims and their inspections, each a titled
 * section with a bare table — no search, no filters, no create button, as in the
 * design. Row-level actions stay.
 *
 * Both tables reuse the list already built for their own section rather than a
 * driver-local copy. The hooks called here are the same ones the tables call, so
 * the KPI figures and the rows below them come from one request each, not two.
 *
 * The design draws both tables with the Accounting tab's columns (Settlement /
 * Pay period / Gross / Deduct / Net) — placeholder content carried over from the
 * frame it was copied from. Claims and inspections keep their own columns.
 */
export function DriverSafetyTab({ driverUuid }: DriverSafetyTabProps) {
  const { rows: claims, isLoading: isLoadingClaims } = useDriverClaimsQuery(driverUuid);
  const { rows: inspections, isLoading: isLoadingInspections } =
    useDriverInspectionsQuery(driverUuid);

  const stats = useMemo(
    () => buildSafetyKpis(buildClaimKpis(claims), inspections),
    [claims, inspections],
  );

  return (
    // 4px gaps of page background between the white sections — the band under
    // the page's tab strip (Figma 1578:116503).
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary">
      <DriverSafetyKpis stats={stats} isLoading={isLoadingClaims || isLoadingInspections} />

      <DetailPageSection title="Claims" maxRows={5}>
        <ClaimsTable driverUuid={driverUuid} hideToolbar autoHeight />
      </DetailPageSection>

      <DetailPageSection title="Inspection" maxRows={3}>
        <InspectionsTable driverUuid={driverUuid} hideToolbar autoHeight />
      </DetailPageSection>

      {/* Lease / owner-operator only (handoff safety 12 §8); renders nothing
          for a company driver or without `pay_decision:read`. */}
      <ReportingBoundary name="driver-charge-backs" variant="compact" fallbackClassName="h-40">
        <ChargeBackItemsSection driverUuid={driverUuid} />
      </ReportingBoundary>

      {/* The SOPs that apply to the driver and their acknowledgments (handoff
          safety 21); renders nothing without `driver:read`. */}
      {SOP_LIBRARY_ENABLED ? (
        <ReportingBoundary name="driver-policies" variant="compact" fallbackClassName="h-40">
          <DriverPoliciesSection driverUuid={driverUuid} />
        </ReportingBoundary>
      ) : null}
    </div>
  );
}
