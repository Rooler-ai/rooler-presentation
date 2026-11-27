"use client";

import { FuelTransactionsTable } from "@/features/fuel-transactions";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { ImportButton } from "@/features/imports";

/**
 * Figma 1136:75647 — a 54px page header over the table, both running edge to
 * edge, so the header's rule spans the full width (the tenant shell's padding
 * is cancelled and reapplied around the content instead).
 */
export default function FuelTransactionsPage() {
  /* Same key the Fuel report exports under — every backend column, the board's
     own view and panel filters as the query. */
  const { onExport, onExportAll, isExportDisabled } = useTableExport(
    EXPORT_TABLE_KEYS.fuel_transactions,
  );

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="flex h-[55px] shrink-0 items-center border-b border-line bg-surface px-4">
        <h1 className="text-xl leading-8 font-medium text-label">Fuel transactions</h1>
      </header>

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <FuelTransactionsTable
          renderToolbarEnd={<ImportButton kind="fuel" invalidateKeys={[["fuel-transactions"]]} />}
          onExport={onExport}
          onExportAll={onExportAll}
          isExportDisabled={isExportDisabled}
        />
      </div>
    </div>
  );
}
