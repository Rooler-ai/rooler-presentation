"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { formatMiles } from "@/shared/lib/format";
import { useFleetUtilizationQuery } from "../../hooks/use-fleet-analytics";
import type { AnalyticsPeriod } from "../../model/types";
import { ReportErrorFallback } from "../report-error-fallback";

const oneDecimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const wholeNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * BAC-331: telemetry `null` means "no telematics feed", not zero — it renders
 * as "—" and never collapses into 0.
 */
const telemetry = (value: number | null, format: Intl.NumberFormat, suffix = ""): string =>
  value === null ? "—" : `${format.format(value)}${suffix}`;

/**
 * Telemetry utilization per truck for the period: driving vs idle hours,
 * utilization %, miles, MPG and fuel figures — one row per unit, ranked by
 * utilization with no-telemetry trucks at the bottom.
 */
export function FleetUtilizationCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useFleetUtilizationQuery(period);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Utilization by truck</CardTitle>
        <CardDescription className="text-label-tertiary">
          Telemetry-connected trucks; — means no telematics
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !data?.length ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-label-secondary">
            No telemetry data for this period.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Truck</TableHead>
                  <TableHead className="text-right">Driving hrs</TableHead>
                  <TableHead className="text-right">Idle hrs</TableHead>
                  <TableHead className="text-right">Utilization</TableHead>
                  <TableHead className="text-right">Miles</TableHead>
                  <TableHead className="text-right">MPG</TableHead>
                  <TableHead className="text-right">Gallons</TableHead>
                  <TableHead className="text-right">Fuel waste</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((truck) => (
                  <TableRow key={truck.truckId}>
                    <TableCell className="font-medium text-label">{truck.truckNumber}</TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {telemetry(truck.drivingHours, oneDecimal)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {telemetry(truck.idleHours, oneDecimal)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label">
                      {telemetry(truck.utilizationPct, oneDecimal, "%")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {truck.totalMiles === null ? "—" : formatMiles(truck.totalMiles)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {telemetry(truck.avgMpg, oneDecimal)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {telemetry(truck.totalGallons, wholeNumber)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {telemetry(truck.fuelWastePct, oneDecimal, "%")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
