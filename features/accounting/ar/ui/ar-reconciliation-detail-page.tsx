"use client";

import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";

import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { isNotFoundError } from "@/shared/lib/errors";
import {
  CompanyBadge,
  NotInSelectionFallback,
  SearchField,
  SummaryHeadlineCard,
  showApiErrorToast,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { DetailPageHeader } from "@/shared/ui/detail-page-header";
import { IconDownload01 } from "@/shared/ui/icons";
import {
  QueryFilterButton,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { toolbarIconButtonClass } from "@/shared/ui/table-toolbar/toolbar-classes";
import { accountingArReconciliationReconciliationLinesQueryConfig } from "@/shared/api/generated/accounting-—-ar-reconciliation/accounting-—-ar-reconciliation";
import type { ArReconciliationDetailRead } from "@/shared/api/generated/models";

import {
  useInfiniteArReconciliationLinesQuery,
  useArReconciliationQuery,
} from "../hooks/use-ar-reconciliation-query";
import { useDownloadArReconciliationSummaryMutation } from "../hooks/use-ar-reconciliation-mutations";
import { formatArMoney } from "../lib/formatters";
import { getArReconciliationLineColumns } from "./ar-reconciliation-line-columns";

/**
 * The filter panel's rules live under their own key: the route also carries `?from=`
 * (the list URL to go back to), and that list reads its own `reconciliation_filters`.
 */
const LINES_FILTERS_PARAM = "lines_filters";

export interface ArReconciliationDetailPageProps {
  runUuid: string;
  onBack: () => void;
}

/**
 * One reconciliation run (Figma 4615:78529): the run's figures as cards, then the
 * invoices it covers against the payer's report, with the summary spreadsheet a click
 * away. Read-only: a posted run's page (`ArReconciliationRunPage` sends drafts to the
 * review screen, where the run is finalized).
 */
export function ArReconciliationDetailPage({ runUuid, onBack }: ArReconciliationDetailPageProps) {
  const { data: run, isLoading, isError, error } = useArReconciliationQuery(runUuid);
  useBreadcrumbLabel(runUuid, run ? `Reconciliation #${run.number}` : null);

  const summaryMutation = useDownloadArReconciliationSummaryMutation();

  // Server-side search across invoice, load, customer and note — debounced.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ar-reconciliation-lines",
    () => accountingArReconciliationReconciliationLinesQueryConfig(runUuid),
  );
  const { rules, setRules } = useUrlFilterRules(LINES_FILTERS_PARAM);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const lines = useInfiniteArReconciliationLinesQuery(runUuid, {
    filters,
    search: search || undefined,
    sort: "ar_invoice.invoice_number:asc",
  });
  const hasReport = Boolean(run?.source_file);
  // Whose run this is earns a place only when the page spans several companies.
  const showCompany = useShowCompanyColumn();
  const { invoicePageHref } = useEntityDetailUrlOpeners();
  const lineColumns = useMemo(
    () => getArReconciliationLineColumns({ hasReport, invoiceHref: invoicePageHref }),
    [hasReport, invoicePageHref],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Back arrow + title (Figma 4615:78530) — no status pill, no actions; the
          run's company beside the title under several companies. */}
      <DetailPageHeader
        title={run ? `Reconciliation #${run.number}` : "Reconciliation"}
        onBack={onBack}
        statusSlot={showCompany && run ? <CompanyBadge company={run.company} /> : undefined}
      />

      {isError && isNotFoundError(error) ? (
        // A 404 under a selection may be a run of a company that is not selected;
        // the key carries the scope, so widening refetches without `onRetry`.
        <NotInSelectionFallback
          title="Reconciliation not found in the selected companies"
          backHref="/accounting/accounts-receivable?tab=reconciliation"
        />
      ) : isError ? (
        <div className="flex h-64 items-center justify-center text-label-secondary">
          Reconciliation not found.
        </div>
      ) : isLoading || !run ? (
        <RunFiguresSkeleton />
      ) : (
        <>
          <RunFigures run={run} />

          <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
            <DataGridTable
              tableId="ar-reconciliation-lines-table"
              columns={lineColumns}
              data={lines.rows}
              getRowId={(row) => row.uuid}
              isLoading={lines.isLoading}
              fetchNextPage={() => void lines.fetchNextPage()}
              hasNextPage={Boolean(lines.hasNextPage)}
              isFetchingNextPage={lines.isFetchingNextPage}
              renderToolbarRight={() => (
                <SearchField
                  value={searchInput}
                  onChange={setSearchInput}
                  aria-label="Search invoices in this reconciliation"
                  className="w-[220px]"
                />
              )}
              /* Search → download → filters → settings (the gear is the grid's own). */
              renderToolbarEnd={
                <>
                  <Button
                    variant="outline"
                    size="icon"
                    className={toolbarIconButtonClass}
                    aria-label="Download summary"
                    title="Download summary"
                    disabled={summaryMutation.isPending}
                    onClick={() =>
                      summaryMutation.mutate(
                        { runUuid, number: run.number },
                        {
                          onError: (error) =>
                            showApiErrorToast(error, "Could not download the summary"),
                        },
                      )
                    }
                  >
                    {summaryMutation.isPending ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <IconDownload01 className="size-4" aria-hidden="true" />
                    )}
                  </Button>
                  <QueryFilterButton
                    config={queryConfig}
                    isLoading={isConfigLoading}
                    activeCount={activeFieldCount(rules)}
                    open={filtersOpen}
                    onOpenChange={setFiltersOpen}
                    className="size-9 shadow-none"
                  />
                </>
              }
              renderBeforeBody={
                <QueryFilterPanel
                  config={queryConfig}
                  rules={rules}
                  onChange={setRules}
                  open={filtersOpen}
                />
              }
              toolbarVariant="bar"
              compactLayout
              autoHeight
            />
          </div>
        </>
      )}
    </div>
  );
}

const figuresStripClass =
  "grid shrink-0 grid-cols-2 gap-2 border-b border-line px-4 py-3 sm:grid-cols-3 xl:grid-cols-6";

/** Red while the payer came up short, green once it balances to the cent. */
const differenceTone = (difference: string) => {
  const value = Number(difference);
  if (value < 0) return "text-accent-red";
  if (value === 0) return "text-accent-green";
  return undefined;
};

/**
 * The run's six figures. "Internal" is literal about its moment: each invoice's balance is
 * re-read when the report is imported, so a payment recorded by hand in between doesn't
 * show up as a short-pay. Payment-only money (report lines that matched none of the run's
 * invoices) is counted apart and is not in External or Difference; neither are fees.
 */
function RunFigures({ run }: { run: ArReconciliationDetailRead }) {
  const figures = [
    { label: "Internal (due at import)", value: formatArMoney(run.expected_total) },
    { label: "External amount", value: formatArMoney(run.received_total) },
    { label: "Invoices", value: String(run.invoice_count) },
    { label: "Payment only amount", value: formatArMoney(run.payment_only_amount ?? "0") },
    { label: "Payment only count", value: String(run.payment_only_count ?? 0) },
    {
      label: "Difference",
      value: formatArMoney(run.difference),
      valueClassName: differenceTone(run.difference),
    },
  ];

  return (
    <div className={figuresStripClass}>
      {figures.map((figure) => (
        <SummaryHeadlineCard
          key={figure.label}
          size="md"
          label={figure.label}
          value={figure.value}
          valueClassName={figure.valueClassName}
          className="min-h-[72px] w-auto min-w-0 [&>span]:truncate"
        />
      ))}
    </div>
  );
}

function RunFiguresSkeleton() {
  return (
    <>
      <div className={figuresStripClass}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[72px] rounded-xl" />
        ))}
      </div>
      <div className="px-4 py-3">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </>
  );
}
