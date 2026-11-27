"use client";

import type { AnalyticsPeriod } from "../../model/types";
import { CustomerRevenueShareCard } from "./customer-revenue-share-card.lazy";
import { FactoringBrokerTable } from "./factoring-broker-table";
import { FactoringReserveCard } from "./factoring-reserve-card";

/** Customer revenue share + factoring reserve/summary-by-broker (BAC-331 §6). */
export function ReceivablesFactoringSection({ period }: { period: AnalyticsPeriod }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CustomerRevenueShareCard period={period} />
        <FactoringReserveCard period={period} />
      </div>
      <FactoringBrokerTable period={period} />
    </div>
  );
}
