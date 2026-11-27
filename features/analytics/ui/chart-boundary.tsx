"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";

interface ChartBoundaryProps {
  /** `boundary` tag on the event — one per widget, kebab-case. */
  name: string;
  /** Card title the fallback repeats so the dashboard grid still reads. */
  title: string;
  /**
   * The chart area's height class — the same one the widget's skeleton uses —
   * so the fallback card keeps the footprint and the grid does not reflow.
   */
  chartClassName: string;
  cardClassName?: string;
  children: ReactNode;
}

/**
 * One boundary per recharts widget (F068). A chart that throws while
 * rendering (a NaN domain, a malformed point, a recharts internal) is reported
 * as that widget and replaced by a same-height card, so the rest of the
 * dashboard stays up and in place. Data errors never reach here — the widgets
 * read `isError` from their queries; this is for render crashes only.
 */
export function ChartBoundary({
  name,
  title,
  chartClassName,
  cardClassName = "h-full rounded-xl",
  children,
}: ChartBoundaryProps) {
  return (
    <ReportingBoundary
      name={name}
      tags={{ widget: "analytics-chart" }}
      fallback={
        <Card className={cardClassName}>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
          </CardHeader>
          <CardContent>
            <CompactErrorFallback
              message="Chart failed to render"
              className={cn("w-full", chartClassName)}
            />
          </CardContent>
        </Card>
      }
    >
      {children}
    </ReportingBoundary>
  );
}
