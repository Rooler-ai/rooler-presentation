"use client";

import { useCallback } from "react";

import { DriversTable, DRIVER_EXPORT_COLUMNS, type DriverRow } from "@/features/drivers";
import { PoolAssignButton, useAssetAssignmentDialogs } from "@/widgets/asset-assignment";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";
import { useScopedHref } from "@/shared/tenancy";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";

/**
 * Figma 1153:76138 — the same shell as Fuel > Transactions and Tolls: a 54px
 * page header over the table, both running edge to edge, so the header's rule
 * spans the full width (the tenant shell's padding is cancelled and reapplied
 * around the content instead).
 *
 * Lives under HR rather than Fleet: a driver is a person the company employs,
 * managed alongside contracts, onboarding and leave. The page renders no
 * section tabs — the sidebar is the navigation.
 *
 * "Add driver" routes to the create wizard (`./drivers/new`) rather than
 * opening a dialog — the flow spans four steps (Figma 1246:81985). A pool
 * row's inline Assign opens the company-assignment dialog mounted here.
 */
export default function DriversPage() {
  const scopedHref = useScopedHref();

  // Every column the backend exports for drivers is offered; the declared list
  // only names and orders the familiar ones.
  const { onExport, onExportAll, isExportDisabled } = useTableExport(
    EXPORT_TABLE_KEYS.drivers,
    DRIVER_EXPORT_COLUMNS,
    { columnsMode: "extend" },
  );

  const { open: openAssignment, dialogs: assignmentDialogs } = useAssetAssignmentDialogs("driver");
  const renderPoolAction = useCallback(
    (row: DriverRow) => (
      <PoolAssignButton
        kind="driver"
        onClick={() =>
          openAssignment("assign", { uuid: row.id, label: row.fullName, company: null })
        }
      />
    ),
    [openAssignment],
  );

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <EntityDetailPanels />

      <header className="flex h-[55px] shrink-0 items-center border-b border-line bg-surface px-4">
        <h1 className="text-xl leading-8 font-medium text-label">Drivers</h1>
      </header>

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <DriversTable
          newDriverHref={scopedHref("/hr/drivers/new")}
          onExport={onExport}
          onExportAll={onExportAll}
          isExportDisabled={isExportDisabled}
          renderPoolAction={renderPoolAction}
        />
      </div>
      {assignmentDialogs}
    </div>
  );
}
