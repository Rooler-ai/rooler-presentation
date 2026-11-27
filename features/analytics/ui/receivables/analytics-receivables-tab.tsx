"use client";

import type { AnalyticsPeriod } from "../../model/types";
import { ReportGroup } from "../report-group";
import { ReceivablesArSection } from "./receivables-ar-section";
import { ReceivablesFactoringSection } from "./receivables-factoring-section";

/**
 * Receivables & factoring tab (BAC-331 §6): invoice aging / cash flow first,
 * then customer concentration and factoring economics.
 */
export function AnalyticsReceivablesTab({ period }: { period: AnalyticsPeriod }) {
  return (
    <div className="flex flex-col gap-8">
      <ReportGroup
        title="Accounts receivable"
        caption="What was billed and what landed, how old the open invoices are, and the cash expected to come in."
      >
        <ReceivablesArSection period={period} />
      </ReportGroup>
      <ReportGroup
        title="Customers and factoring"
        caption="Who the revenue comes from, and what factoring holds back and costs."
      >
        <ReceivablesFactoringSection period={period} />
      </ReportGroup>
    </div>
  );
}
