"use client";

import { useMemo, useState, type ReactNode } from "react";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { ButtonsGroup, SearchField } from "@/shared/ui";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import { QueryFilterError } from "@/shared/ui/query-filters";

import { useLicenseHoldsOverview } from "../hooks/use-license-holds-overview";
import { useLicenseHoldsUrl } from "../hooks/use-license-holds-url";
import {
  ATTENTION_KIND_LABEL,
  attentionKind,
  attentionWhat,
  matchesFocus,
  matchesSearch,
  type AttentionRow,
} from "../lib/attention";
import {
  disqualificationStageColor,
  disqualificationStageLabel,
  noticeState,
} from "../lib/license-hold-format";
import { ATTENTION_KINDS, type AttentionFocus, type AttentionKind } from "../model/url-state";
import { DriverCell, DueCell, StatusChip, TwoLines, TypeChip, emptyCell } from "./list-cells";
import { ALL_OPTION, DriverFilter, ToolbarSelect, ToolbarToggle } from "./list-toolbar";
import { TicketLink } from "./record-parts";
import { useRowSteps } from "./row-step";

const TABLE_ID = "safety-license-holds";

const FOCUS_LABEL: Record<AttentionFocus, string> = {
  holding: "Holding dispatch",
  proof: "Needs proof of reinstatement",
  likely: "Likely, to review",
  unsigned: "Unsigned notices",
};

const TYPE_OPTIONS = [
  { value: ALL_OPTION, label: "All types" },
  ...ATTENTION_KINDS.map((kind) => ({ value: kind, label: ATTENTION_KIND_LABEL[kind] })),
];

/**
 * The row's status, short, for the chip: the notice's one state, or the
 * disqualification's hold / proof / review — and how a closed one ended. The
 * stage's full line is the What happened cell.
 */
const rowStatus = (row: AttentionRow): { label: string; color: string } => {
  if (row.kind === "notice") return noticeState(row.record, formatDate);
  const { stage, holds_dispatch: holds } = row.record;
  const color = disqualificationStageColor(stage);
  if (stage === "needs_proof") return { label: "Needs proof of reinstatement", color };
  if (holds) return { label: "Holding dispatch", color: "var(--accent-red)" };
  if (stage === "likely") return { label: "To review", color };
  if (stage === "reinstated" || stage === "cleared") {
    return { label: disqualificationStageLabel(row.record, formatDate), color };
  }
  return { label: "Waiting on the office", color };
};

function getAttentionColumns(
  driverHref: (uuid: string) => string,
  renderStep: (row: AttentionRow) => ReactNode,
): ColumnDef<AttentionRow>[] {
  return [
    {
      id: "driver",
      accessorFn: (row) => row.record.driver?.name ?? "",
      header: "Driver",
      size: 220,
      minSize: 160,
      cell: ({ row }) => (
        <DriverCell
          driver={row.original.record.driver}
          href={driverHref}
          dispatchAlerted={Boolean(row.original.record.dispatch_alerted_at)}
        />
      ),
    },
    {
      id: "what",
      accessorFn: (row) => attentionWhat(row, formatDate).main,
      header: "What happened",
      size: 360,
      minSize: 240,
      meta: { grow: true },
      cell: ({ row }) => {
        const item = row.original;
        const what = attentionWhat(item, formatDate);
        const citationUuid = item.kind === "notice" ? item.record.citation_uuid : null;
        return (
          <TwoLines
            main={what.main}
            sub={
              what.sub ??
              (citationUuid ? (
                <TicketLink citationUuid={citationUuid} label="Open the ticket" />
              ) : null)
            }
          />
        );
      },
    },
    {
      id: "type",
      accessorFn: (row) => ATTENTION_KIND_LABEL[attentionKind(row)],
      header: "Type",
      size: 180,
      minSize: 130,
      cell: ({ row }) => <TypeChip label={ATTENTION_KIND_LABEL[attentionKind(row.original)]} />,
    },
    {
      id: "status",
      accessorFn: (row) => rowStatus(row).label,
      header: "Status",
      size: 230,
      minSize: 150,
      cell: ({ row }) => <StatusChip {...rowStatus(row.original)} />,
    },
    {
      id: "due",
      accessorFn: (row) =>
        row.kind === "notice" ? row.record.due_on : (row.record.review_due_at ?? ""),
      header: "Due",
      size: 190,
      minSize: 140,
      cell: ({ row }) => {
        const item = row.original;
        if (item.kind === "disqualification") {
          // A likely row's own deadline: when someone must have looked at it.
          if (item.record.stage !== "likely" || !item.record.review_due_at) return emptyCell;
          return <TwoLines main={formatDateTime(item.record.review_due_at)} sub="Review by" />;
        }
        // The driver's written notice; once signed the date no longer runs.
        return (
          <DueCell
            dueOn={item.record.due_on}
            late={item.record.late}
            open={!item.record.signed_at}
            what="Signed notice"
          />
        );
      },
    },
    {
      id: "next_step",
      header: "Next",
      size: 250,
      minSize: 180,
      enableSorting: false,
      cell: ({ row }) => renderStep(row.original),
    },
  ];
}

/**
 * The page's one list (Figma 6820:88506) — every disqualification and notice
 * that holds a driver from dispatch or offers the office a step, the holds
 * first; "Show closed" adds the rest under them. Built from the two lists as
 * they come (`useLicenseHoldsOverview`). A summary card narrows it
 * (`?focus=`), and so do the quick filters on the left — the type (`?type=`),
 * the driver — and the search over the loaded rows on the right. A row opens its record; "Next"
 * opens the step's form.
 */
export function HoldsTable() {
  const { driverPageHref } = useEntityDetailUrlOpeners();
  const {
    focus,
    kind,
    driverUuid,
    showClosed,
    setFocus,
    setKind,
    setDriver,
    setShowClosed,
    openNotice,
    openDisqualification,
  } = useLicenseHoldsUrl();
  const overview = useLicenseHoldsOverview();
  const { renderStep, forms } = useRowSteps();
  const [search, setSearch] = useState("");
  const columns = useMemo(
    () => getAttentionColumns(driverPageHref, renderStep),
    [driverPageHref, renderStep],
  );
  const rows = useMemo(
    () =>
      [...overview.rows, ...(showClosed ? overview.closed : [])].filter(
        (row) =>
          (!focus || matchesFocus(row, focus)) &&
          (!kind || attentionKind(row) === kind) &&
          matchesSearch(row, search, formatDate),
      ),
    [overview.rows, overview.closed, showClosed, focus, kind, search],
  );
  const filtered = Boolean(focus || driverUuid || kind || search.trim());
  const closedCount = overview.closed.length;

  return (
    <>
      <DataGridTable
        tableId={TABLE_ID}
        autoHeight
        // The two-line rows' height, so the loading rows are the loaded ones'.
        estimatedRowHeight={55}
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={(row) => `${row.kind}:${row.id}`}
        isLoading={overview.isLoading}
        onRowClick={(row) =>
          row.kind === "notice" ? openNotice(row.id) : openDisqualification(row.id)
        }
        emptyState={
          overview.isError ? (
            false
          ) : (
            <div className="flex flex-col items-center gap-1 py-8 text-center">
              <p className="text-sm font-medium text-label">
                {filtered ? "Nothing here matches" : "Nothing needs action"}
              </p>
              <p className="max-w-md text-sm text-label-secondary">
                {filtered
                  ? "Clear the search, the card or the filters to see everything that is open."
                  : "No driver is held from dispatch for their license, and no notice or disqualification is waiting on the office."}
              </p>
            </div>
          )
        }
        settingsButton="custom"
        renderToolbarLeft={() => (
          // The quick filters on the left, as on the other boards; they wrap rather than overflow.
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <ToolbarSelect
              ariaLabel="Filter by type"
              value={kind ?? ALL_OPTION}
              options={TYPE_OPTIONS}
              onChange={(value) => setKind(value === ALL_OPTION ? null : (value as AttentionKind))}
            />
            <DriverFilter value={driverUuid} onChange={setDriver} />
            <ToolbarToggle pressed={showClosed} onToggle={() => setShowClosed(!showClosed)}>
              Show closed{overview.ready && closedCount > 0 ? ` · ${closedCount}` : ""}
            </ToolbarToggle>
            {focus ? (
              <ToolbarToggle pressed onToggle={() => setFocus(null)}>
                {FOCUS_LABEL[focus]} ×
              </ToolbarToggle>
            ) : null}
          </div>
        )}
        renderToolbarRight={(_table, { settingsMenu }) => (
          // The search on the right, next to the settings cell.
          <>
            <SearchField
              value={search}
              onChange={setSearch}
              aria-label="Search the list"
              placeholder="Driver or what happened"
              className="w-60"
            />
            <ButtonsGroup className="shrink-0 [&>button]:w-9">{settingsMenu}</ButtonsGroup>
          </>
        )}
        renderBeforeBody={
          <QueryFilterError
            isError={overview.isError}
            error={overview.error}
            fallback="Couldn't load the license holds"
            onRetry={() => void overview.refetch()}
            isRetrying={overview.isFetching}
          />
        }
      />
      {forms}
    </>
  );
}
