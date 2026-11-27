"use client";

import { useMemo, useState } from "react";

import { cn } from "@/shared/lib/cn";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { apSettlementTransactionsApi } from "../../api/ap-settlement-transactions";
import { usePayrollRunQuery } from "../../hooks/use-payroll-runs-query";
import {
  getTransactionFilterSupport,
  useBulkChargeTransactionsMutation,
  useSettlementFuelTransactionsQuery,
  useSettlementTollTransactionsQuery,
} from "../../hooks/use-settlement-transactions";
import { ChargeTransactionsSection } from "./charge-transactions-section";
import { getFuelTransactionColumns, getTollTransactionColumns } from "./transaction-columns";
import type { SettlementLineSectionProps } from "./types";

/** Which bucket of the driver's transactions the tab is showing. */
type TransactionsView = "pending" | "charged";

/**
 * Default the window to the run's own period, so the tab opens on the
 * transactions this settlement would actually sweep — and any deviation the
 * operator makes from it is deliberate and visible.
 */
const useDefaultRange = (payrollRunUuid: string) => {
  const { data: run } = usePayrollRunQuery(payrollRunUuid);
  return useMemo(
    () => ({ from: run?.period_start ?? null, to: run?.period_end ?? null }),
    [run?.period_start, run?.period_end],
  );
};

function ViewTab({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-sm text-label transition-all",
        active
          ? "bg-surface font-semibold shadow-[0px_1px_8px_0px_rgba(137,134,134,0.25)]"
          : "font-medium",
      )}
    >
      {label}
      <span className="inline-flex size-5 items-center justify-center rounded-full bg-surface-card text-xs font-semibold tabular-nums text-label">
        {count}
      </span>
    </button>
  );
}

/**
 * Both buckets come from the transactions list rather than from
 * `charge-lines?kind=…`: a charged transaction still carries its station,
 * gallons, plaza and card, where a charge line carries none of that —
 * `ChargeLineRead` has no fuel or toll block, so reading the charged bucket off
 * charge lines would strip a row of everything identifying it the moment it was
 * charged.
 */
function TransactionsTabs({
  view,
  onViewChange,
  pendingCount,
  chargedCount,
}: {
  view: TransactionsView;
  onViewChange: (view: TransactionsView) => void;
  pendingCount: number;
  chargedCount: number;
}) {
  return (
    <div className="inline-flex h-9 shrink-0 items-center gap-1 self-start rounded-[10px] border border-line bg-surface-secondary p-1">
      <ViewTab
        active={view === "pending"}
        label="To charge"
        count={pendingCount}
        onClick={() => onViewChange("pending")}
      />
      <ViewTab
        active={view === "charged"}
        label="Charged"
        count={chargedCount}
        onClick={() => onViewChange("charged")}
      />
    </div>
  );
}

export function FuelTransactionsSection({
  dplUuid,
  driverUuid,
  payrollRunUuid,
  editable,
}: SettlementLineSectionProps) {
  const [view, setView] = useState<TransactionsView>("pending");
  const defaultRange = useDefaultRange(payrollRunUuid);
  const [range, setRange] = useState<{ from: string | null; to: string | null } | null>(null);
  const active = range ?? defaultRange;

  const { data: config } = useQueryConfig("fuel-transactions", () =>
    apSettlementTransactionsApi.fuelQueryConfig(),
  );
  const support = getTransactionFilterSupport(config);
  const scope = { driverUuid, from: active.from, to: active.to };

  // Both buckets stay loaded so the tab counts are real and switching is instant.
  const pending = useSettlementFuelTransactionsQuery(scope, support, false);
  const charged = useSettlementFuelTransactionsQuery(scope, support, true);
  const shown = view === "pending" ? pending : charged;

  const chargeMutation = useBulkChargeTransactionsMutation("fuel", { dplUuid, payrollRunUuid });
  const columns = useMemo(() => getFuelTransactionColumns(), []);

  return (
    <ChargeTransactionsSection
      label="Fuel"
      tableId={`ap-settlement-fuel-${dplUuid}-${view}`}
      columns={columns}
      rows={shown.rows}
      getRowId={(row) => row.uuid}
      isLoading={shown.isLoading}
      fetchNextPage={() => void shown.fetchNextPage()}
      hasNextPage={Boolean(shown.hasNextPage)}
      isFetchingNextPage={shown.isFetchingNextPage}
      showDateRange={support.postDate}
      range={active}
      onRangeChange={setRange}
      onCharge={(uuids) => chargeMutation.mutateAsync(uuids)}
      isCharging={chargeMutation.isPending}
      editable={editable}
      canCharge={view === "pending"}
      tabs={
        <TransactionsTabs
          view={view}
          onViewChange={setView}
          pendingCount={pending.total}
          chargedCount={charged.total}
        />
      }
      driverFilterUnavailable={config != null && !support.driver}
    />
  );
}

export function TollTransactionsSection({
  dplUuid,
  driverUuid,
  payrollRunUuid,
  editable,
}: SettlementLineSectionProps) {
  const [view, setView] = useState<TransactionsView>("pending");
  const defaultRange = useDefaultRange(payrollRunUuid);
  const [range, setRange] = useState<{ from: string | null; to: string | null } | null>(null);
  const active = range ?? defaultRange;

  const { data: config } = useQueryConfig("toll-transactions", () =>
    apSettlementTransactionsApi.tollQueryConfig(),
  );
  const support = getTransactionFilterSupport(config);
  const scope = { driverUuid, from: active.from, to: active.to };

  const pending = useSettlementTollTransactionsQuery(scope, support, false);
  const charged = useSettlementTollTransactionsQuery(scope, support, true);
  const shown = view === "pending" ? pending : charged;

  const chargeMutation = useBulkChargeTransactionsMutation("toll", { dplUuid, payrollRunUuid });
  const columns = useMemo(() => getTollTransactionColumns(), []);

  return (
    <ChargeTransactionsSection
      label="Toll"
      tableId={`ap-settlement-tolls-${dplUuid}-${view}`}
      columns={columns}
      rows={shown.rows}
      getRowId={(row) => row.uuid}
      isLoading={shown.isLoading}
      fetchNextPage={() => void shown.fetchNextPage()}
      hasNextPage={Boolean(shown.hasNextPage)}
      isFetchingNextPage={shown.isFetchingNextPage}
      showDateRange={support.postDate}
      range={active}
      onRangeChange={setRange}
      onCharge={(uuids) => chargeMutation.mutateAsync(uuids)}
      isCharging={chargeMutation.isPending}
      editable={editable}
      canCharge={view === "pending"}
      tabs={
        <TransactionsTabs
          view={view}
          onViewChange={setView}
          pendingCount={pending.total}
          chargedCount={charged.total}
        />
      }
      driverFilterUnavailable={config != null && !support.driver}
    />
  );
}
