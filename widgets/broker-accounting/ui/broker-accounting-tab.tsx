"use client";

import { ArInvoicesTable } from "@/features/accounting/ar";

export type BrokerAccountingTabProps = {
  brokerUuid: string;
};

/**
 * "AR invoices" section of the broker detail page: that broker's AR invoices —
 * `ArInvoicesTable` scoped by `brokerUuid` (the `TollsTable`/`RunSettlementsTable`
 * recipe: `supportsFilter` confirms the endpoint filters on `load.broker.uuid`
 * before the query runs, the Customer column drops since every row is this
 * broker's).
 *
 * The heading is the table's own `title` rather than a `DetailPageSection`
 * wrapper: the grid brings a 60px toolbar bar for the settings gear, and a
 * heading above it would leave that bar as an empty line under the title
 * (Figma 3998:86219 puts them on one row).
 */
export function BrokerAccountingTab({ brokerUuid }: BrokerAccountingTabProps) {
  return (
    <section className="flex min-h-0 flex-1 flex-col bg-surface px-4 pb-3">
      <ArInvoicesTable
        brokerUuid={brokerUuid}
        hideToolbar
        title="AR invoices"
        filtersParamKey="ar_invoice_filters"
      />
    </section>
  );
}
