"use client";

import type { AnalyticsPeriod } from "../../model/types";
import { ArAgingCard } from "./ar-aging-card";
import { ArInvoicedVsCollectedChart } from "./ar-invoiced-vs-collected-chart.lazy";
import { ArUpcomingCard } from "./ar-upcoming-card";
import { OtherDepositsCard } from "./deposits-other-card";

/** AR aging + submitted/collections/upcoming/other-deposits (BAC-331 §6). */
export function ReceivablesArSection({ period }: { period: AnalyticsPeriod }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ArInvoicedVsCollectedChart period={period} />
        <ArAgingCard period={period} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ArUpcomingCard period={period} />
        <OtherDepositsCard period={period} />
      </div>
    </div>
  );
}
