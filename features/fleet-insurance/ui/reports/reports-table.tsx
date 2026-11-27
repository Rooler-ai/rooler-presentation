"use client";

import { useMemo, useState } from "react";

import { fleetInsuranceReportsQueryConfig } from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import type { ReportRead } from "@/shared/api/generated/models";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable, RowActionButtons, type RowAction } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import {
  IconBarChart03,
  IconDownload01,
  IconFile06,
  IconPlus,
  IconSend01,
} from "@/shared/ui/icons";
import { QueryFilterError, useQueryConfig } from "@/shared/ui/query-filters";

import { useCanReadCoverages, useCoveragesQuery } from "../../hooks/use-coverages";
import { useInsuranceReportsQuery, useReportFileDownload } from "../../hooks/use-reports";
import { COVERAGES_NO_ACCESS_HINT } from "../../lib/coverages";
import {
  canReportOn,
  coverageOptionLabel,
  reportActions,
  REPORT_SORT_FIELDS,
  reportsSortParam,
} from "../../lib/reports";
import { coverageKindLabel } from "../../model/types";
import { AuditExportDialog } from "./audit-export-dialog";
import { GenerateReportDialog } from "./generate-report-dialog";
import { ReportBilledDialog } from "./report-billed-dialog";
import { ReportDetailDrawer } from "./report-detail-drawer";
import { ReportReconcileDialog } from "./report-reconcile-dialog";
import { getReportsColumns } from "./reports-columns";
import { SendReportDialog } from "./send-report-dialog";

const ALL = "all";
/** URL key of this tab's sort — prefixed, the Insurance page hosts other tables. */
const SORT_PARAM = "reports_sort";

function ReportsEmptyState({ filtered }: { filtered: boolean }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-2 py-10 text-center">
      <IconBarChart03 className="size-8 text-label-tertiary" aria-hidden="true" />
      <p className="text-base/6 font-medium text-label">
        {filtered ? "No usage reports for this coverage yet" : "No usage reports yet"}
      </p>
      <p className="text-sm/5 text-label-secondary">
        Reports are built automatically after each month or quarter closes, for every coverage with
        a report frequency and basis set in the Policies tab. Only the period that just closed is
        built — use Generate report for an earlier one.
      </p>
    </div>
  );
}

/**
 * Fleet › Insurance › Reports (`docs/guides/fleet/05-insurance-notices-and-reports.md`):
 * the usage reports — coverage, period, units in service, unit-days, miles
 * and where they came from, sent or not — filtered by coverage. A row opens
 * its detail (the per-unit rows); newest period first, Period and Status
 * sortable; CSV / PDF per row; Send, Generate report
 * (`fleet_insurance:manage`) and the yearly Audit export in the toolbar.
 */
export function ReportsTable() {
  const canManage = useCan(PERMISSIONS.FLEET_INSURANCE_MANAGE);
  const canReadDrivers = useCan(PERMISSIONS.INSURANCE_REPORT_DRIVERS);
  const permissions = { canManage, canReadDrivers };
  const [coverageFilter, setCoverageFilter] = useState<string>(ALL);
  const coverage = coverageFilter === ALL ? null : coverageFilter;

  const { data: queryConfig } = useQueryConfig(
    "fleet-insurance-reports",
    fleetInsuranceReportsQueryConfig,
  );
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(REPORT_SORT_FIELDS, SORT_PARAM);
  const reports = useInsuranceReportsQuery({
    coverage,
    sort: reportsSortParam(sortParam, queryConfig?.sortable),
  });
  const coveragesQuery = useCoveragesQuery();
  const canReadCoverages = useCanReadCoverages();
  const coverages = useMemo(() => coveragesQuery.data ?? [], [coveragesQuery.data]);
  const files = useReportFileDownload();

  const [openReportUuid, setOpenReportUuid] = useState<string | null>(null);
  // The report stays set while a dialog fades out.
  const [dialogReport, setDialogReport] = useState<ReportRead | null>(null);
  const [openDialog, setOpenDialog] = useState<"send" | "billed" | "reconcile" | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);

  const columns = useMemo(
    () => withServerSortability(getReportsColumns(), REPORT_SORT_FIELDS, queryConfig?.sortable),
    [queryConfig?.sortable],
  );
  const hasReportable = coverages.some(canReportOn);
  const coveragesUnavailable = coveragesQuery.isError || !canReadCoverages;
  const coveragesUnavailableHint = canReadCoverages
    ? "The coverages couldn't be loaded."
    : COVERAGES_NO_ACCESS_HINT;

  const showDialog = (dialog: "send" | "billed" | "reconcile", report: ReportRead) => {
    setDialogReport(report);
    setOpenDialog(dialog);
  };
  const dialogProps = (dialog: "send" | "billed" | "reconcile") => ({
    report: dialogReport,
    open: openDialog === dialog,
    onOpenChange: (next: boolean) => setOpenDialog(next ? dialog : null),
  });

  const rowActions = (report: ReportRead): RowAction[] => [
    {
      label: "Download CSV",
      icon: <IconDownload01 className="size-4" aria-hidden="true" />,
      onSelect: () => void files.download(report, "csv"),
      disabled: files.busy,
    },
    ...(reportActions(report, permissions).downloadPdf
      ? [
          {
            label: "Download PDF",
            icon: <IconFile06 className="size-4" aria-hidden="true" />,
            onSelect: () => void files.download(report, "pdf"),
            disabled: files.busy,
          },
        ]
      : []),
    ...(reportActions(report, permissions).send
      ? [
          {
            label: report.sent_at ? "Send again" : "Send",
            icon: <IconSend01 className="size-4" aria-hidden="true" />,
            onSelect: () => showDialog("send", report),
          },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="fleet-insurance-reports"
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={reports.rows}
        getRowId={(row) => row.uuid}
        serverSorting={{ sorting, onSortingChange }}
        isLoading={reports.isLoading}
        fetchNextPage={() => void reports.fetchNextPage()}
        hasNextPage={Boolean(reports.hasNextPage)}
        isFetchingNextPage={reports.isFetchingNextPage}
        onRowClick={(row) => setOpenReportUuid(row.uuid)}
        renderRowActions={(row) => <RowActionButtons actions={rowActions(row)} />}
        emptyState={<ReportsEmptyState filtered={coverage !== null} />}
        renderToolbarLeft={() => (
          <Select value={coverageFilter} onValueChange={setCoverageFilter}>
            <SelectTrigger
              className="h-9 w-[280px] max-w-full rounded-[10px] border-line bg-surface"
              aria-label="Filter by coverage"
              title={canReadCoverages ? undefined : COVERAGES_NO_ACCESS_HINT}
            >
              <SelectValue placeholder="All coverages" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All coverages</SelectItem>
              {coverages.map((item) => (
                <SelectItem key={item.uuid} value={item.uuid}>
                  {coverageOptionLabel(item, coverageKindLabel)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        renderToolbarEnd={
          <>
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[10px]"
              onClick={() => setAuditOpen(true)}
              disabled={coveragesUnavailable}
              title={coveragesUnavailable ? coveragesUnavailableHint : undefined}
            >
              <IconDownload01 className="size-4" aria-hidden="true" />
              Audit export
            </Button>
            {canManage ? (
              <Button
                type="button"
                className="h-9 rounded-[10px]"
                onClick={() => setGenerateOpen(true)}
                disabled={coveragesUnavailable}
                title={
                  coveragesUnavailable
                    ? coveragesUnavailableHint
                    : !hasReportable && !coveragesQuery.isLoading
                      ? "No coverage has a report basis yet."
                      : undefined
                }
              >
                <IconPlus className="size-4" aria-hidden="true" />
                Generate report
              </Button>
            ) : null}
          </>
        }
        renderBeforeBody={
          <QueryFilterError
            isError={reports.isError}
            error={reports.error}
            fallback="Couldn't load the usage reports"
            onRetry={() => void reports.refetch()}
            isRetrying={reports.isFetching}
          />
        }
      />

      <ReportDetailDrawer
        reportUuid={openReportUuid}
        open={openReportUuid !== null}
        onClose={() => setOpenReportUuid(null)}
        permissions={permissions}
        onSend={(report) => showDialog("send", report)}
        onRecordBilled={(report) => showDialog("billed", report)}
        onReconcile={(report) => showDialog("reconcile", report)}
      />

      {canManage ? (
        <>
          <GenerateReportDialog
            open={generateOpen}
            onOpenChange={setGenerateOpen}
            coverages={coverages}
            initialCoverageUuid={coverage}
            onGenerated={(report) => setOpenReportUuid(report.uuid)}
          />
          <SendReportDialog
            {...dialogProps("send")}
            coverage={coverages.find((item) => item.uuid === dialogReport?.coverage?.uuid)}
          />
          <ReportBilledDialog {...dialogProps("billed")} />
          <ReportReconcileDialog {...dialogProps("reconcile")} />
        </>
      ) : null}

      <AuditExportDialog
        open={auditOpen}
        onOpenChange={setAuditOpen}
        coverages={coverages}
        initialCoverageUuid={coverage}
      />
    </div>
  );
}
