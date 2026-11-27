import { useMemo } from "react";

import { useDocumentAccountingSync, type AccountingSyncState } from "@/entities/accounting-sync";
import { useScopeKey } from "@/shared/tenancy";

import { apDriverPayrollLinesKeys, apPayrollRunsKeys } from "../api/query-keys";

/**
 * A driver settlement's place in the accounting system (QuickBooks): whether it
 * is offered the Sync button, `dialogRequest()` for the dialog the button
 * opens, and `followUp` — call it after settling or recalling, since in
 * automatic mode the settlement then syncs on its own a few seconds later (its
 * own read is asked again). The settlements' caches (its own read, the lists whose rows show its state) and
 * the payroll runs' roll-up are re-read when a sync ends.
 */
export const useSettlementAccountingSync = (
  dplUuid: string,
  line:
    | {
        company: { uuid: string };
        statement_number?: string | null;
        accounting_sync?: AccountingSyncState | null;
      }
    | undefined,
) => {
  const scopeKey = useScopeKey();
  const invalidateKeys = useMemo(
    () => [apDriverPayrollLinesKeys.all(scopeKey), apPayrollRunsKeys.all(scopeKey)],
    [scopeKey],
  );
  const followUpKeys = useMemo(
    () => [apDriverPayrollLinesKeys.detail(scopeKey, dplUuid)],
    [scopeKey, dplUuid],
  );

  return useDocumentAccountingSync({
    document: "settlement",
    uuid: dplUuid,
    // The number alone: the label becomes the title of the sync's background
    // task, which is kept in localStorage — no driver's name there.
    label: line?.statement_number?.trim() || "Settlement",
    companyUuid: line?.company.uuid,
    sync: line?.accounting_sync,
    invalidateKeys,
    followUpKeys,
  });
};
