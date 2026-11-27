"use client";

import { useState } from "react";

import { formatMoney } from "@/shared/lib/format";
import { EntitySelect, SegmentedControl } from "@/shared/ui";
import { Card, CardContent, CardHeader } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";

import type { SafetyVehicleType, VehicleSafetyCards } from "../../api/safety-analytics";
import { useVehicleSafetyCardsQuery } from "../../hooks/use-safety-analytics";
import type { AnalyticsPeriod } from "../../model/types";
import { ReportErrorFallback } from "../report-error-fallback";

const VEHICLE_TYPES: { value: SafetyVehicleType; label: string }[] = [
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
];

const moneyOrDash = (value: number | null): string => (value === null ? "—" : formatMoney(value));

interface Cell {
  label: string;
  value: string;
  sub: string;
}

/** The figures of a unit as the two endpoints give them: claims first, then inspections. */
const cells = (data: VehicleSafetyCards): Cell[] => [
  {
    label: "Open claims",
    value: String(data.openClaimsCount),
    sub: moneyOrDash(data.openClaimsAmount),
  },
  {
    label: "Closed claims",
    value: String(data.closedClaimsCount),
    sub: moneyOrDash(data.closedClaimsAmount),
  },
  {
    label: "Claims balance",
    value: moneyOrDash(data.balance),
    sub: `${data.balanceCases} ${data.balanceCases === 1 ? "case" : "cases"}`,
  },
  {
    label: "Inspections",
    value: String(data.inspectionsThisPeriod),
    sub: `${data.inspectionsPrevPeriod} the period before`,
  },
  {
    label: "Pass rate",
    value: data.passRatePct === null ? "—" : `${data.passRatePct.toFixed(0)}%`,
    sub: `${data.passed} passed · ${data.failed} failed`,
  },
  {
    label: "Inspection cost",
    value: moneyOrDash(data.inspectionCost),
    sub: data.overdue > 0 ? `${data.overdue} overdue` : "none overdue",
  },
];

/**
 * One unit's safety cut (`vehicle-claims-balance` + `vehicle-inspection-summary`):
 * both endpoints take one vehicle, so the card carries its own truck / trailer
 * picker beside the page period — the twin of {@link DriverSafetyCard}.
 */
export function VehicleSafetyCard({ period }: { period: AnalyticsPeriod }) {
  const [vehicleType, setVehicleType] = useState<SafetyVehicleType>("truck");
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const { data, isFetching, isError, error, refetch } = useVehicleSafetyCardsQuery(
    period,
    vehicleType,
    vehicleId,
  );

  const pickType = (next: string) => {
    setVehicleType(next as SafetyVehicleType);
    // A truck's uuid means nothing to the trailer endpoint.
    setVehicleId(null);
  };

  return (
    <Card className="rounded-xl">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[15px] font-semibold text-label">Vehicle safety</h3>
          <p className="text-xs text-label-tertiary">
            Claims and inspections for one unit over the selected period
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SegmentedControl
            value={vehicleType}
            onValueChange={pickType}
            options={VEHICLE_TYPES}
            ariaLabel="Vehicle type"
          />
          <div className="w-56">
            <EntitySelect
              key={vehicleType}
              entityType={vehicleType}
              value={vehicleId}
              onChange={setVehicleId}
              params={{ allowUnavailable: true }}
              placeholder={vehicleType === "truck" ? "Select a truck" : "Select a trailer"}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {vehicleId === null ? (
          <div className="flex h-[104px] items-center justify-center text-sm text-label-secondary">
            Pick a {vehicleType} to see its safety record.
          </div>
        ) : isFetching && !data ? (
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line lg:grid-cols-6">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-[104px] rounded-none" />
            ))}
          </div>
        ) : data ? (
          <div className="grid grid-cols-2 divide-x divide-line rounded-xl border border-line bg-surface-card lg:grid-cols-6">
            {cells(data).map((cell) => (
              <div key={cell.label} className="flex flex-col gap-1 p-4">
                <span className="text-xs text-label-tertiary">{cell.label}</span>
                <span className="text-xl font-semibold text-label tabular-nums">{cell.value}</span>
                <span className="text-xs text-label-secondary tabular-nums">{cell.sub}</span>
              </div>
            ))}
          </div>
        ) : isError ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : null}
      </CardContent>
    </Card>
  );
}
