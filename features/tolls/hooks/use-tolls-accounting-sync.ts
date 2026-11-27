import { useMemo } from "react";

import {
  countOf,
  useAccountingSyncListOffer,
  type AccountingSyncDialogRequest,
  type AccountingSyncItem,
} from "@/entities/accounting-sync";
import type { TollTransactionRead } from "@/shared/api/generated/models";
import { PERMISSIONS } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { tollKeys } from "../api/query-keys";
import { formatAgency, formatDate, formatMoney } from "../lib/formatters";

/** A toll has no number of its own — the result list names it by amount, agency and day. */
const toItem = (toll: TollTransactionRead): AccountingSyncItem => {
  const day = toll.exit_at ?? toll.entry_at ?? toll.post_date;
  const agency = formatAgency(toll);
  return {
    uuid: toll.uuid,
    label: [
      formatMoney(toll.toll_charge, toll.currency),
      agency === "—" ? null : agency,
      day ? formatDate(day) : null,
    ]
      .filter(Boolean)
      .join(" · "),
    companyUuid: toll.company?.uuid ?? null,
  };
};

/**
 * "Sync" for the checked rows of the tolls table: `offered` says whether the
 * table gets the action (the user may update tolls and there is a platform to
 * sync to), `forTolls` makes the request `AccountingSyncDialog` takes.
 *
 * Every toll may be sent; the answer says what became of it. One that no
 * company owns yet is refused ("Assign it to a company before syncing it"), a
 * refund is skipped.
 */
export const useTollsAccountingSync = () => {
  const scopeKey = useScopeKey();
  const offer = useAccountingSyncListOffer(PERMISSIONS.TOLL_UPDATE);

  return useMemo(
    () => ({
      // `offered` — the Sync action; `connected` — the "Sync" column; `systemName`.
      ...offer,
      /** `onStarted` — the table's "clear selection", run once the sync has started. */
      forTolls: (
        tolls: TollTransactionRead[],
        onStarted?: () => void,
      ): AccountingSyncDialogRequest => ({
        document: "toll",
        subject: countOf(tolls.length, "toll"),
        items: tolls.map(toItem),
        invalidateKeys: [tollKeys.all(scopeKey)],
        onStarted,
      }),
    }),
    [offer, scopeKey],
  );
};
