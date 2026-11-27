"use client";

import { useMemo, type ReactNode } from "react";

import type { ReportRead } from "@/shared/api/generated/models";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatDateTime, formatMoney } from "@/shared/lib/format";
import { GridTable, gridTableBodyCellClass, gridTableHeadCellClass } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { DetailPanelBody, ResponsiveDetailShell } from "@/shared/ui/detail-shell";
import {
  IconCheckCircle,
  IconDownload01,
  IconEye,
  IconSend01,
  IconUploadCloud01,
} from "@/shared/ui/icons";

import { useAcordFieldsQuery } from "../../hooks/use-notices";
import {
  useInsuranceReportQuery,
  useOpenReportFile,
  useReportFileDownload,
} from "../../hooks/use-reports";
import {
  formatReportDifference,
  formatReportQuantity,
  formatReportRowValue,
  reconcileOutcomeLabel,
  REPORT_DIFFERENCE_LABEL,
  reportActions,
  reportMilesLabel,
  reportPeriodLabel,
  reportPolicyLabel,
  reportRowColumns,
  reportRowKey,
} from "../../lib/reports";
import { ReportStatusPill } from "./reports-columns";

/**
 * One usage report (right-hand drawer): the totals, who it went to, the
 * downloads, what the insurer billed and how it was settled, and its rows — one per unit in the period, laid out in the
 * ACORD 129 column order with the usage columns after (on / off dates, where
 * the dates came from, unit-days, miles and their source).
 */
export function ReportDetailDrawer({
  reportUuid,
  open,
  onClose,
  permissions,
  onSend,
  onRecordBilled,
  onReconcile,
}: {
  reportUuid: string | null;
  open: boolean;
  onClose: () => void;
  permissions: ReportPermissions;
  onSend: (report: ReportRead) => void;
  onRecordBilled: (report: ReportRead) => void;
  onReconcile: (report: ReportRead) => void;
}) {
  const isMobile = useIsMobile();
  const query = useInsuranceReportQuery(open ? reportUuid : null);

  return (
    <ResponsiveDetailShell
      isMobile={isMobile}
      open={open}
      onCloseAction={onClose}
      sheetAriaTitle="Usage report"
      sheetClassName="!w-full bg-surface p-0 sm:!max-w-[960px]"
      sheetBodyClassName="flex min-h-full flex-col"
      sheetShowClose={false}
      sheetOverlay
      drawerBodyClassName="px-0"
    >
      <DetailPanelBody
        isLoading={query.isLoading}
        isError={query.isError}
        errorMessage="Couldn't load the report."
        detail={query.data}
        notFoundMessage="Report not found"
        skeletonRows={6}
        render={(report) => (
          <ReportDetailView
            report={report}
            onClose={onClose}
            permissions={permissions}
            onSend={() => onSend(report)}
            onRecordBilled={() => onRecordBilled(report)}
            onReconcile={() => onReconcile(report)}
          />
        )}
      />
    </ResponsiveDetailShell>
  );
}

type ReportPermissions = { canManage: boolean; canReadDrivers: boolean };

function SummaryItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-line bg-surface p-3">
      <span className="text-xs font-medium text-label-tertiary">{label}</span>
      <span className="min-w-0 text-sm/5 font-medium text-label">{children}</span>
    </div>
  );
}

function ReportFileButton({ fileUuid, name }: { fileUuid: string; name: string }) {
  const { open, openingUuid } = useOpenReportFile();
  return (
    <Button
      type="button"
      variant="outline"
      className="h-9 rounded-[10px]"
      onClick={() => void open(fileUuid, name)}
      disabled={openingUuid !== null}
    >
      {openingUuid === fileUuid ? (
        <Spinner className="size-4" />
      ) : (
        <IconEye className="size-4" aria-hidden="true" />
      )}
      {`View ${name}`}
    </Button>
  );
}

/** What the insurer billed: its numbers, the differences, its files and the decision. */
function ReportBillingSection({ report }: { report: ReportRead }) {
  const differences = report.differences ?? [];
  const hasBilling =
    report.billed_units != null ||
    report.billed_miles != null ||
    report.billed_amount != null ||
    Boolean(report.endorsement_file_uuid || report.invoice_file_uuid);
  if (!hasBilling && !report.reconciled_at) return null;
  const outcome = reconcileOutcomeLabel(report.reconcile_outcome);

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h3 className="text-base/6 font-medium text-label">What the insurer billed</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryItem label="Units billed">{formatReportQuantity(report.billed_units)}</SummaryItem>
        <SummaryItem label="Miles billed">{formatReportQuantity(report.billed_miles)}</SummaryItem>
        <SummaryItem label="Invoice amount">
          {report.billed_amount != null ? formatMoney(report.billed_amount) : "—"}
        </SummaryItem>
      </div>
      {differences.length > 0 ? (
        <GridTable minWidth="min-w-[480px]" className="min-w-0">
          <TableHeader className="bg-surface-secondary">
            <TableRow>
              {["", "Reported", "Billed", "Difference"].map((label) => (
                <TableHead key={label} className={gridTableHeadCellClass}>
                  {label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {differences.map((row) => (
              <TableRow key={row.field}>
                <TableCell className={gridTableBodyCellClass}>
                  {REPORT_DIFFERENCE_LABEL[row.field] ?? row.field}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {formatReportQuantity(row.reported)}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {formatReportQuantity(row.billed)}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {formatReportDifference(row.difference)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </GridTable>
      ) : null}
      {report.endorsement_file_uuid || report.invoice_file_uuid ? (
        <div className="flex flex-wrap items-center gap-2">
          {report.endorsement_file_uuid ? (
            <ReportFileButton fileUuid={report.endorsement_file_uuid} name="endorsement" />
          ) : null}
          {report.invoice_file_uuid ? (
            <ReportFileButton fileUuid={report.invoice_file_uuid} name="invoice" />
          ) : null}
        </div>
      ) : null}
      {outcome ? (
        <p className="text-sm/5 text-label-secondary">
          {`${outcome}${report.reconciled_at ? ` on ${formatDate(report.reconciled_at)}` : ""}.`}
          {report.reconcile_note ? ` ${report.reconcile_note}` : ""}
        </p>
      ) : null}
    </section>
  );
}

function ReportDetailView({
  report,
  onClose,
  permissions,
  onSend,
  onRecordBilled,
  onReconcile,
}: {
  report: ReportRead;
  onClose: () => void;
  permissions: ReportPermissions;
  onSend: () => void;
  onRecordBilled: () => void;
  onReconcile: () => void;
}) {
  const acordFields = useAcordFieldsQuery();
  const columns = useMemo(() => reportRowColumns(acordFields.data), [acordFields.data]);
  const files = useReportFileDownload();
  const rows = report.rows ?? [];
  const { miles, source } = reportMilesLabel(report);
  const sentTo = report.sent_to ?? [];
  const actions = reportActions(report, permissions);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-start justify-between gap-3 border-b border-line bg-surface px-4 py-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-xl leading-8 font-medium text-label">
              {reportPeriodLabel(report.period_start, report.period_end)}
            </h2>
            <ReportStatusPill status={report.status} />
          </div>
          <p className="truncate text-sm/5 text-label-secondary">
            {reportPolicyLabel(report)}
            {report.coverage?.label ? ` · ${report.coverage.label}` : ""} ·{" "}
            {formatDate(report.period_start)} – {formatDate(report.period_end)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 text-base leading-8 font-medium text-status-red hover:opacity-80"
        >
          Close
        </button>
      </header>

      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => void files.download(report, "csv")}
            disabled={files.busy}
          >
            {files.isDownloading(report, "csv") ? (
              <Spinner className="size-4" />
            ) : (
              <IconDownload01 className="size-4" aria-hidden="true" />
            )}
            CSV
          </Button>
          {actions.downloadPdf ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[10px]"
              onClick={() => void files.download(report, "pdf")}
              disabled={files.busy}
            >
              {files.isDownloading(report, "pdf") ? (
                <Spinner className="size-4" />
              ) : (
                <IconDownload01 className="size-4" aria-hidden="true" />
              )}
              PDF
            </Button>
          ) : null}
          {actions.downloadDrivers ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[10px]"
              onClick={() => void files.download(report, "drivers")}
              disabled={files.busy}
              title="Every download is logged."
            >
              {files.isDownloading(report, "drivers") ? (
                <Spinner className="size-4" />
              ) : (
                <IconDownload01 className="size-4" aria-hidden="true" />
              )}
              Driver schedule
            </Button>
          ) : null}
          {actions.send ? (
            <Button type="button" className="h-9 rounded-[10px]" onClick={onSend}>
              <IconSend01 className="size-4" aria-hidden="true" />
              {report.sent_at ? "Send again" : "Send"}
            </Button>
          ) : null}
          {actions.recordBilled ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[10px]"
              onClick={onRecordBilled}
            >
              <IconUploadCloud01 className="size-4" aria-hidden="true" />
              Add endorsement or invoice
            </Button>
          ) : null}
          {actions.reconcile ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[10px]"
              onClick={onReconcile}
            >
              <IconCheckCircle className="size-4" aria-hidden="true" />
              Reconcile
            </Button>
          ) : null}
        </div>
        {actions.downloadDrivers ? (
          <p className="text-sm/5 text-label-tertiary">
            The driver schedule has license numbers and dates of birth. Every download is logged.
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <SummaryItem label="Units in service">
            {report.units_in_service.toLocaleString("en-US")}
          </SummaryItem>
          <SummaryItem label="Unit-days">{report.unit_days.toLocaleString("en-US")}</SummaryItem>
          <SummaryItem label="Miles">
            {miles}
            {source && miles !== "—" ? (
              <span className="text-label-secondary"> · {source}</span>
            ) : null}
          </SummaryItem>
          <SummaryItem label="Generated">{formatDateTime(report.created_at)}</SummaryItem>
          <SummaryItem label="Due">{report.due_on ? formatDate(report.due_on) : "—"}</SummaryItem>
          {report.drivers_on_schedule != null ? (
            <SummaryItem label="Drivers on the schedule">
              {report.drivers_on_schedule.toLocaleString("en-US")}
            </SummaryItem>
          ) : null}
        </div>

        {report.sent_at ? (
          <p className="text-sm/5 text-label-secondary">
            {`Sent ${formatDateTime(report.sent_at)}${
              sentTo.length > 0 ? ` to ${sentTo.join(", ")}` : ""
            }.`}
          </p>
        ) : null}

        <ReportBillingSection report={report} />

        <section className="flex min-w-0 flex-col gap-2">
          <h3 className="text-base/6 font-medium text-label">
            Units <span className="text-label-tertiary">{rows.length}</span>
          </h3>
          {rows.length === 0 ? (
            <p className="rounded-xl border border-line p-4 text-sm/5 text-label-secondary">
              No unit was on this coverage during the period.
            </p>
          ) : (
            <GridTable minWidth="min-w-[3400px]" className="min-w-0">
              <TableHeader className="bg-surface-secondary">
                <TableRow>
                  {columns.map((column) => (
                    <TableHead key={column.key} className={cn(gridTableHeadCellClass, "w-40")}>
                      {column.label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => (
                  <TableRow key={reportRowKey(row, index)}>
                    {columns.map((column) => {
                      const text = formatReportRowValue(row, column.key);
                      return (
                        <TableCell
                          key={column.key}
                          className={cn(
                            gridTableBodyCellClass,
                            "truncate",
                            text === "—" && "text-label-tertiary",
                          )}
                          title={text === "—" ? undefined : text}
                        >
                          {text}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </GridTable>
          )}
        </section>
      </div>
    </div>
  );
}
