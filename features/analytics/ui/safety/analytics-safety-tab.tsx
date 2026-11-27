"use client";

import type { ReactNode } from "react";

import type { AnalyticsPeriod } from "../../model/types";
import { ReportGroup } from "../report-group";
import { DriverSafetyTable } from "./driver-safety-table";
import { SafetyCostChart } from "./safety-cost-chart.lazy";
import { SafetySummaryCards } from "./safety-summary-cards";
import { VehicleSafetyCard } from "./vehicle-safety-card";

/**
 * Safety analytics over the selected companies, from the `/analytics/`
 * safety endpoints only (BAC-514): the period's summary with vs-previous
 * trends, every driver's record as a paged table, the monthly safety spend,
 * one unit's claims and inspections (the vehicle endpoints take one unit per
 * request, so that card keeps its picker), and the carrier's public FMCSA
 * record to close.
 *
 * The public record is a sibling feature (`carrier-safety`), so the page
 * passes it in — a feature may not import another feature.
 */
export function AnalyticsSafetyTab({
  period,
  publicRecord,
}: {
  period: AnalyticsPeriod;
  /** `<CarrierSafetyTab />`, when the reader may look carriers up. */
  publicRecord?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-8">
      <ReportGroup
        title="In the period"
        caption="Claims, inspections, violations and their cost across the selected companies, against the days before."
      >
        <SafetySummaryCards period={period} />
      </ReportGroup>
      <ReportGroup
        title="By driver"
        caption="Each driver's cases, claims, inspections and SMS points in the period; the money under a count is what it cost."
      >
        <DriverSafetyTable period={period} />
      </ReportGroup>
      <ReportGroup
        title="Safety spend"
        caption="Claims and inspections spend by month across the selected companies, the last seven months."
      >
        <SafetyCostChart period={period} />
      </ReportGroup>
      <ReportGroup
        title="By unit"
        caption="Claims and inspections of one truck or trailer over the period — pick it in the card."
      >
        <VehicleSafetyCard period={period} />
      </ReportGroup>
      {publicRecord ? (
        <ReportGroup
          title="Public Safety Record"
          caption="FMCSA's public record for one carrier — its own 24-month window, not the period above."
        >
          {publicRecord}
        </ReportGroup>
      ) : null}
    </div>
  );
}
