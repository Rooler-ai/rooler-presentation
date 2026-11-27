import { useMemo } from "react";

import {
  countOf,
  useAccountingSyncListOffer,
  type AccountingSyncDialogRequest,
  type AccountingSyncItem,
} from "@/entities/accounting-sync";
import { PERMISSIONS } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { workOrdersKeys } from "../api/query-keys";

/** What the Sync action needs of a work order row. */
interface WorkOrderSyncRow {
  uuid: string;
  workOrderNumber: string;
  company: { uuid: string } | null;
}

const toItem = (workOrder: WorkOrderSyncRow): AccountingSyncItem => ({
  uuid: workOrder.uuid,
  label: workOrder.workOrderNumber,
  companyUuid: workOrder.company?.uuid ?? null,
});

/**
 * "Sync" for the checked rows of the work orders table: `offered` says whether
 * the table gets the action (the user may update work orders and there is a
 * platform to sync to), `forWorkOrders` makes the request `AccountingSyncDialog`
 * takes.
 *
 * Every work order may be sent; the answer says what became of it. Only one
 * that is completed, paid and not on a bill is booked (as a purchase) — a work
 * order on a bill is `skipped`, its bill books it.
 */
export const useWorkOrdersAccountingSync = () => {
  const scopeKey = useScopeKey();
  const offer = useAccountingSyncListOffer(PERMISSIONS.WORK_ORDER_UPDATE);

  return useMemo(
    () => ({
      // `offered` — the Sync action; `connected` — the "Sync" column; `systemName`.
      ...offer,
      /** `onStarted` — the table's "clear selection", run once the sync has started. */
      forWorkOrders: (
        workOrders: WorkOrderSyncRow[],
        onStarted?: () => void,
      ): AccountingSyncDialogRequest => ({
        document: "work_order",
        subject: countOf(workOrders.length, "work order"),
        items: workOrders.map(toItem),
        invalidateKeys: [workOrdersKeys.all(scopeKey)],
        onStarted,
      }),
    }),
    [offer, scopeKey],
  );
};
