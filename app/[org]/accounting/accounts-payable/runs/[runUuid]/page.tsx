"use client";

import { useCallback } from "react";
import { useParams } from "next/navigation";

import { PayrollRunDetailView, type DriverPayrollLineRow } from "@/features/accounting/ap";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";
import { useScopedRouter } from "@/shared/ui";

export default function PayrollRunDetailPage() {
  const router = useScopedRouter();
  const params = useParams<{ runUuid: string }>();
  const runUuid = params.runUuid;
  // The run's statements export — scoped to this run by the table's own query.
  const { onExportAll, isExportDisabled } = useTableExport(EXPORT_TABLE_KEYS.driver_payroll_lines);

  const goToList = useCallback(() => {
    router.push("/accounting/accounts-payable/runs");
  }, [router]);

  const goToSettlement = useCallback(
    (row: DriverPayrollLineRow) => {
      router.push(`/accounting/accounts-payable/runs/${runUuid}/settlements/${row.uuid}`);
    },
    [router, runUuid],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PayrollRunDetailView
        runUuid={runUuid}
        onBack={goToList}
        onDeleted={goToList}
        onOpenSettlement={goToSettlement}
        onExportAll={onExportAll}
        isExportDisabled={isExportDisabled}
      />
      <EntityDetailPanels />
    </div>
  );
}
