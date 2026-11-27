"use client";

import { useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  fleetInsuranceGenerateReport,
  fleetInsuranceGetPolicy,
  fleetInsuranceGetReport,
  fleetInsuranceListReports,
  fleetInsuranceReportBilled,
  fleetInsuranceReportReconcile,
  fleetInsuranceSendReport,
} from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import {
  fileManagementCreateNewFolder,
  fileManagementGetFileUrl,
  fileManagementListFilesAndFolders,
  fileManagementUploadFile,
} from "@/shared/api/generated/file-management/file-management";
import type {
  ReconcileIn,
  ReportBilledIn,
  ReportCreate,
  ReportRead,
  ReportSendIn,
} from "@/shared/api/generated/models";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { fleetInsuranceKeys } from "../api/query-keys";
import {
  downloadDriverSchedule,
  downloadReportCsv,
  downloadReportPdf,
} from "../lib/reports-download";
import { reportPeriodFilters } from "../lib/reports";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";

/**
 * Usage reports (`docs/guides/fleet/05-insurance-notices-and-reports.md`).
 * Errors are the caller's to show with `showApiErrorToast` — the dialogs stay
 * open on a refusal, so the toast belongs next to them. No realtime wiring
 * here: every write refreshes the report queries.
 */

const PAGE_SIZE = 50;

/**
 * The usage reports, optionally one coverage's, in `sort` order
 * (`reportsSortParam`: the picked column, else newest period first).
 */
export function useInsuranceReportsQuery({
  coverage,
  sort,
}: {
  coverage: string | null;
  sort?: string;
}) {
  const scopeKey = useScopeKey();
  const params = { coverage: coverage ?? undefined, sort, limit: PAGE_SIZE };
  const query = useInfiniteQuery({
    queryKey: fleetInsuranceKeys.reports(scopeKey, params),
    queryFn: ({ pageParam }) => fleetInsuranceListReports({ ...params, page: pageParam }),
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
    placeholderData: (previous) => previous,
  });
  const rows: ReportRead[] = useFlattenInfinitePages(query.data?.pages, (page) => page.items ?? []);
  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
}

/**
 * A company's reports of exactly one period, for the "this replaces the report
 * for that period" warning of the Generate form. Pinned to the company: the
 * list answers for one company only, whatever is selected on the page.
 */
export function useReportsForPeriodQuery(companyUuid: string | null, start: string, end: string) {
  const scopeKey = useScopeKey();
  const params = { filters: reportPeriodFilters(start, end), limit: 200 };
  return useQuery({
    queryKey: fleetInsuranceKeys.reports(scopeKey, { ...params, companyUuid }),
    queryFn: () => fleetInsuranceListReports(params, companyRequestOptions(companyUuid)),
    enabled: Boolean(scopeKey && companyUuid && start && end),
    select: (page) => page.items ?? [],
  });
}

/** One report with its `rows`. */
export function useInsuranceReportQuery(reportUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetInsuranceKeys.report(scopeKey, reportUuid ?? ""),
    queryFn: () => fleetInsuranceGetReport(reportUuid!),
    enabled: Boolean(scopeKey && reportUuid),
  });
}

function useRefreshReports() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: fleetInsuranceKeys.reportsAll(scopeKey) });
}

/** Build (or rebuild — the earlier report for the period is replaced) a coverage's report. */
export function useGenerateInsuranceReportMutation() {
  const refresh = useRefreshReports();
  return useMutation({
    mutationKey: ["fleet-insurance", "reports", "generate"],
    mutationFn: (body: ReportCreate) => fleetInsuranceGenerateReport(body),
    onSuccess: () => refresh(),
  });
}

/** Email the CSV + PDF; no `to` = the policy's recipient, else the coverage's contact or claims email. */
export function useSendInsuranceReportMutation() {
  const refresh = useRefreshReports();
  return useMutation({
    mutationKey: ["fleet-insurance", "reports", "send"],
    mutationFn: ({ reportUuid, body }: { reportUuid: string; body: ReportSendIn }) =>
      fleetInsuranceSendReport(reportUuid, body),
    onSuccess: () => refresh(),
  });
}

/** The report's policy: who a blank "To" goes to and whether it reports drivers. */
export function useReportPolicyQuery(policyUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetInsuranceKeys.policy(scopeKey, policyUuid ?? ""),
    queryFn: () => fleetInsuranceGetPolicy(policyUuid!),
    enabled: Boolean(scopeKey && policyUuid),
  });
}

/** The company's folder the insurer's endorsements and invoices are kept in. */
const BILLING_FOLDER_NAME = "Insurance reports";

/**
 * Store an endorsement or invoice in the file manager and answer its uuid.
 * A report isn't a file owner, so the file sits on the report's company, in
 * one folder made by the first upload.
 */
async function uploadBillingFile(companyUuid: string, file: File): Promise<string> {
  const owner = { owner_type: "companies", owner_uuid: companyUuid };
  const listing = await fileManagementListFilesAndFolders({ ...owner, page: 1, limit: 200 });
  const folderUuid =
    listing.folders.find((folder) => folder.name === BILLING_FOLDER_NAME)?.uuid ??
    (await fileManagementCreateNewFolder({ ...owner, name: BILLING_FOLDER_NAME })).uuid;
  const uploaded = await fileManagementUploadFile({
    ...owner,
    folder_uuid: folderUuid,
    files: [file],
  });
  const fileUuid = uploaded.files[0]?.uuid;
  if (!fileUuid) throw new Error("The upload answered without a file.");
  return fileUuid;
}

/** Store the insurer's endorsement or invoice; answers the `file_uuid` to record it with. */
export function useUploadBillingFileMutation() {
  return useMutation({
    mutationKey: ["fleet-insurance", "reports", "billed", "upload"],
    mutationFn: ({ report, file }: { report: ReportRead; file: File }) => {
      const companyUuid = report.company?.uuid;
      if (!companyUuid) throw new Error("The report has no company to file this under.");
      return uploadBillingFile(companyUuid, file);
    },
  });
}

/** Record what the insurer billed, with the already stored document if there is one. */
export function useRecordReportBilledMutation() {
  const refresh = useRefreshReports();
  return useMutation({
    mutationKey: ["fleet-insurance", "reports", "billed"],
    mutationFn: ({ reportUuid, body }: { reportUuid: string; body: ReportBilledIn }) =>
      fleetInsuranceReportBilled(reportUuid, body),
    onSuccess: () => refresh(),
  });
}

/** Accept the billed numbers, or open a task to ask the agent to correct them. */
export function useReconcileReportMutation() {
  const refresh = useRefreshReports();
  return useMutation({
    mutationKey: ["fleet-insurance", "reports", "reconcile"],
    mutationFn: ({ reportUuid, body }: { reportUuid: string; body: ReconcileIn }) =>
      fleetInsuranceReportReconcile(reportUuid, body),
    onSuccess: () => refresh(),
  });
}

/**
 * Open a stored endorsement or invoice in a new tab. The tab opens inside the
 * click (browsers block one opened after an await) and is pointed at the
 * signed link once it arrives.
 */
export function useOpenReportFile() {
  const [openingUuid, setOpeningUuid] = useState<string | null>(null);
  const open = async (fileUuid: string, name: string) => {
    setOpeningUuid(fileUuid);
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const { url } = await fileManagementGetFileUrl(fileUuid);
      if (tab) tab.location.href = url;
      else window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      tab?.close();
      logger.captureException(error, { source: "fleet-insurance/reports/open-file" });
      showApiErrorToast(error, `Couldn't open the ${name}.`);
    } finally {
      setOpeningUuid(null);
    }
  };
  return { open, openingUuid };
}

type ReportDownloadKind = "csv" | "pdf" | "drivers";

const DOWNLOAD_ERROR_LABEL: Record<ReportDownloadKind, string> = {
  csv: "CSV",
  pdf: "PDF",
  drivers: "driver schedule",
};

const DOWNLOADERS: Record<ReportDownloadKind, (report: ReportRead) => Promise<void>> = {
  csv: downloadReportCsv,
  pdf: downloadReportPdf,
  drivers: downloadDriverSchedule,
};

/**
 * A report's CSV / PDF download with its own pending flag (one at a time).
 * Toasts the outcome; a refusal's sentence comes from the parsed blob body.
 */
export function useReportFileDownload() {
  const [downloading, setDownloading] = useState<string | null>(null);
  const download = async (report: ReportRead, kind: ReportDownloadKind) => {
    setDownloading(`${report.uuid}:${kind}`);
    try {
      await DOWNLOADERS[kind](report);
    } catch (error) {
      // HTTP failures are already reported by the interceptor (a no-op here);
      // this is the only report for a local throw (blob handling).
      logger.captureException(error, { source: `fleet-insurance/reports/download-${kind}` });
      showApiErrorToast(error, `Couldn't download the ${DOWNLOAD_ERROR_LABEL[kind]}.`);
    } finally {
      setDownloading(null);
    }
  };
  const isDownloading = (report: ReportRead, kind: ReportDownloadKind) =>
    downloading === `${report.uuid}:${kind}`;
  return { download, isDownloading, busy: downloading !== null };
}
