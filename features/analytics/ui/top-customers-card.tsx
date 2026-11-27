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
import { formatMoney } from "@/shared/lib/format";
import { useTopCustomersQuery } from "../hooks/use-analytics";
import { useEntityDrillDown } from "../hooks/use-drill-down";
import { CUSTOMER_LOAD_PHASES, type CustomerLoadPhase, type AnalyticsPeriod } from "../model/types";
import { DrillDownLink } from "./drill-down-link";
import { ReportErrorFallback } from "./report-error-fallback";

const PHASE_LABELS: Record<CustomerLoadPhase, string> = {
  upcoming: "Upcoming",
  dispatched: "Dispatched",
  inTransit: "In transit",
  delivered: "Delivered",
  canceled: "Canceled",
};

/**
 * Top customers by revenue: one row per customer, the period revenue plus
 * booked loads split across lifecycle phases — same data the bar version
 * plotted, now as columns instead of a stacked bar.
 */
export function TopCustomersCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useTopCustomersQuery(period);
  const brokerHref = useEntityDrillDown("broker");

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Top customers</CardTitle>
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
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Loads</TableHead>
                  {CUSTOMER_LOAD_PHASES.map((phase) => (
                    <TableHead key={phase} className="text-right">
                      {PHASE_LABELS[phase]}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data ?? []).map((customer) => (
                  <TableRow key={customer.customerId}>
                    <TableCell className="font-medium text-label">
                      <DrillDownLink href={brokerHref(customer.brokerUuid, customer.name)}>
                        {customer.name}
                      </DrillDownLink>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label">
                      {formatMoney(customer.revenue)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {customer.loads}
                    </TableCell>
                    {CUSTOMER_LOAD_PHASES.map((phase) => (
                      <TableCell
                        key={phase}
                        className="text-right tabular-nums text-label-secondary"
                      >
                        {customer.phases[phase]}
                      </TableCell>
                    ))}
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
