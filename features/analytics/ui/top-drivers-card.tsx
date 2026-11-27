"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { formatMiles, formatMoney } from "@/shared/lib/format";
import { useTopDriversQuery } from "../hooks/use-analytics";
import { useEntityDrillDown } from "../hooks/use-drill-down";
import type { AnalyticsPeriod } from "../model/types";
import { DrillDownLink } from "./drill-down-link";
import { ReportErrorFallback } from "./report-error-fallback";

export function TopDriversCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useTopDriversQuery(period);
  const driverHref = useEntityDrillDown("driver");

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Top drivers</CardTitle>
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
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Driver</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="text-right">Loads</TableHead>
                <TableHead className="text-right">Miles</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data ?? []).map((driver) => (
                <TableRow key={driver.driverId}>
                  <TableCell className="font-medium text-label">
                    <DrillDownLink href={driverHref(driver.driverUuid, driver.name)}>
                      {driver.name}
                    </DrillDownLink>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-label">
                    {formatMoney(driver.revenue)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {driver.loads}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {formatMiles(driver.miles)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
