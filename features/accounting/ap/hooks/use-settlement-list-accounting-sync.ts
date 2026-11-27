import { useMemo } from "react";

import {
  countOf,
  useAccountingSyncListOffer,
  type AccountingSyncDialogRequest,
  type AccountingSyncItem,
} from "@/entities/accounting-sync";
import { fetchAllPages } from "@/shared/api/pagination";
import { PERMISSIONS } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { apDriverPayrollLinesApi } from "../api/ap-driver-payroll-lines";
import { apDriverPayrollLinesKeys, apPayrollRunsKeys } from "../api/query-keys";
import { toDriverPayrollLinesListParams } from "../lib/list-params";

/** What the Sync action needs of a statement row. */
interface SettlementSyncRow {
  uuid: string;
  statement_number: string | null;
  driver_name: string;
  company_uuid: string | null;
}

/** What it needs of a payroll run row — synced as every settlement inside it. */
interface PayrollRunSyncRow {
  uuid: string;
  company: { uuid: string } | null;
}

const toItem = (line: SettlementSyncRow): AccountingSyncItem => ({
  uuid: line.uuid,
  label: [line.statement_number?.trim(), line.driver_name.trim()].filter(Boolean).join(" · "),
  companyUuid: line.company_uuid,
});

/**
 * "Sync" for the checked rows of a payroll table: `offered` says whether the
 * table gets the action (the user may update payroll and there is a platform
 * to sync to), and the two builders make the request `AccountingSyncDialog`
 * takes — for statements, and for payroll runs, which
 * stand for every settlement they hold (read when the sync starts, not before).
 */
export const useSettlementListAccountingSync = () => {
  const scopeKey = useScopeKey();
  const offer = useAccountingSyncListOffer(PERMISSIONS.AP_PAYROLL_UPDATE);

  return useMemo(() => {
    // The settlements' own caches (rows and pages show the state) and the runs' roll-up.
    const invalidateKeys = [
      apDriverPayrollLinesKeys.all(scopeKey),
      apPayrollRunsKeys.all(scopeKey),
    ];
    return {
      // `offered` — the Sync action; `connected` — the "Sync" column; `systemName`.
      ...offer,
      /** `onStarted` — the table's "clear selection", run once the sync has started. */
      forSettlements: (
        lines: SettlementSyncRow[],
        onStarted?: () => void,
      ): AccountingSyncDialogRequest => ({
        document: "settlement",
        subject: countOf(lines.length, "statement"),
        items: lines.map(toItem),
        invalidateKeys,
        onStarted,
      }),
      forRuns: (
        runs: PayrollRunSyncRow[],
        onStarted?: () => void,
      ): AccountingSyncDialogRequest => ({
        document: "settlement",
        subject: countOf(runs.length, "payroll run"),
        invalidateKeys,
        onStarted,
        // Every checked run at once, each read to its end; the settlements
        // keep the runs' order.
        items: async () => {
          const perRun = await Promise.all(
            runs.map(async (run) => {
              const lines = await fetchAllPages(({ page, limit }) =>
                apDriverPayrollLinesApi.list(
                  toDriverPayrollLinesListParams({ payroll_run_uuid: run.uuid, page, limit }),
                ),
              );
              return lines.map((line) =>
                toItem({
                  uuid: line.uuid,
                  statement_number: line.statement_number ?? null,
                  driver_name: line.driver.full_name,
                  company_uuid: line.company?.uuid ?? run.company?.uuid ?? null,
                }),
              );
            }),
          );
          return perRun.flat();
        },
      }),
    };
  }, [offer, scopeKey]);
};
