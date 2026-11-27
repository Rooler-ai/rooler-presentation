"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";

import { useLoadLinesQuery } from "../../hooks/use-load-lines";
import { ChargeKind } from "@/shared/api/generated/models";

import { useChargeLinesByKindQuery } from "../../hooks/use-charge-lines";
import { usePayLinesQuery } from "../../hooks/use-pay-lines";
import { useAccessoryLinesQuery } from "../../hooks/use-accessory-lines";
import { LoadLinesSection } from "./load-lines-section";
import { ChargeLinesSection } from "./charge-lines-section";
import { RecurringChargeLinesSection } from "./recurring-charge-lines-section";
import { FuelTransactionsSection, TollTransactionsSection } from "./fuel-toll-sections";
import { usePayrollRunQuery } from "../../hooks/use-payroll-runs-query";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { apSettlementTransactionsApi } from "../../api/ap-settlement-transactions";
import {
  getTransactionFilterSupport,
  useSettlementFuelTransactionsQuery,
  useSettlementTollTransactionsQuery,
} from "../../hooks/use-settlement-transactions";
import { PayLinesSection } from "./pay-lines-section";
import { AccessoryLinesSection } from "./accessory-lines-section";
import { DriverBalancesSection } from "./driver-balances-section";
import { SettlementSummaryTab } from "./settlement-summary-tab";
import type { SettlementLineSectionProps } from "./types";

function TabLabel({ label, count }: { label: string; count: number }) {
  return (
    <span className="flex items-center gap-1.5">
      {label}
      <span className="inline-flex size-5 items-center justify-center rounded-full bg-surface-card text-xs font-semibold text-label tabular-nums">
        {count}
      </span>
    </span>
  );
}

/**
 * Tabbed container composing the settlement child-line sections. Opens on
 * Summary — Trips, Charges, Pay and Balances on one screen — with each source
 * still on its own tab. Each tab shows its row count; counts come from the same list queries the sections use
 * (deduped by TanStack Query). Section logic lives in the per-section files.
 */
export function SettlementLineItems(props: SettlementLineSectionProps) {
  const { dplUuid, driverUuid, payrollRunUuid } = props;
  const trips = useLoadLinesQuery(dplUuid).total;
  // One call per source, same as the sections make — the counts and the rows
  // then come from the same cached query rather than a shared response split
  // two ways.
  const charges = useChargeLinesByKindQuery(dplUuid, ChargeKind.one_time).total;
  const recurring = useChargeLinesByKindQuery(dplUuid, ChargeKind.recurring).total;
  const pays = usePayLinesQuery(dplUuid).total;
  const accessories = useAccessoryLinesQuery({ driverUuid, payrollRunUuid }).total;
  // The balance installments this settlement recovers — the same query the tab
  // runs, so the count and the rows agree. Counting the driver's open accounts
  // instead would show a number the tab never lists.
  const balances = useChargeLinesByKindQuery(dplUuid, ChargeKind.balance).total;
  // Un-charged, billable transactions in the run's window — the rows each tab
  // offers to charge. Same query the section runs, so this costs nothing extra.
  const runQuery = usePayrollRunQuery(payrollRunUuid);
  const window = {
    driverUuid,
    from: runQuery.data?.period_start ?? null,
    to: runQuery.data?.period_end ?? null,
  };
  // Filter support is resolved the same way the sections do it — same cached
  // `/query-config`, so the filter string matches and both share one request.
  // Guessing it here would build a different query key and fire a second call
  // with a shape the endpoint may reject.
  const { data: fuelConfig } = useQueryConfig("fuel-transactions", () =>
    apSettlementTransactionsApi.fuelQueryConfig(),
  );
  const { data: tollConfig } = useQueryConfig("toll-transactions", () =>
    apSettlementTransactionsApi.tollQueryConfig(),
  );
  // The badge counts both buckets, so a settlement whose fuel is already charged
  // does not read as empty. Same queries the section runs — one request each.
  const fuelSupport = getTransactionFilterSupport(fuelConfig);
  const tollSupport = getTransactionFilterSupport(tollConfig);
  const fuel =
    useSettlementFuelTransactionsQuery(window, fuelSupport, false).total +
    useSettlementFuelTransactionsQuery(window, fuelSupport, true).total;
  const tolls =
    useSettlementTollTransactionsQuery(window, tollSupport, false).total +
    useSettlementTollTransactionsQuery(window, tollSupport, true).total;

  return (
    <Tabs defaultValue="summary" className="w-full gap-0">
      <TabsList className="relative z-10">
        <TabsTrigger value="summary">Summary</TabsTrigger>
        <TabsTrigger value="trips">
          <TabLabel label="Trips" count={trips} />
        </TabsTrigger>
        <TabsTrigger value="charges">
          <TabLabel label="Charges" count={charges} />
        </TabsTrigger>
        <TabsTrigger value="recurring">
          <TabLabel label="Recurring" count={recurring} />
        </TabsTrigger>
        <TabsTrigger value="pays">
          <TabLabel label="Pay" count={pays} />
        </TabsTrigger>
        <TabsTrigger value="fuel">
          <TabLabel label="Fuel" count={fuel} />
        </TabsTrigger>
        <TabsTrigger value="toll">
          <TabLabel label="Toll" count={tolls} />
        </TabsTrigger>
        <TabsTrigger value="accessories">
          <TabLabel label="Accessories" count={accessories} />
        </TabsTrigger>
        <TabsTrigger value="balances">
          <TabLabel label="Balances" count={balances} />
        </TabsTrigger>
      </TabsList>

      <TabsContent value="summary">
        <SettlementSummaryTab {...props} counts={{ trips, charges, pays, balances }} />
      </TabsContent>
      <TabsContent value="trips">
        <LoadLinesSection {...props} />
      </TabsContent>
      <TabsContent value="charges">
        <ChargeLinesSection {...props} />
      </TabsContent>
      <TabsContent value="recurring">
        <RecurringChargeLinesSection {...props} />
      </TabsContent>
      <TabsContent value="pays">
        <PayLinesSection {...props} />
      </TabsContent>
      <TabsContent value="fuel">
        <FuelTransactionsSection {...props} />
      </TabsContent>
      <TabsContent value="toll">
        <TollTransactionsSection {...props} />
      </TabsContent>
      <TabsContent value="accessories">
        <AccessoryLinesSection {...props} />
      </TabsContent>
      <TabsContent value="balances">
        <DriverBalancesSection {...props} />
      </TabsContent>
    </Tabs>
  );
}
