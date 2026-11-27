"use client";

import { useMemo, useState } from "react";

import { safetyBasicMeta, type SafetyTone } from "@/entities/safety";
import type {
  CompanyCrashRow,
  DisputeCard,
  InspectionListItem,
  SmsOverviewResponse,
  ViolationRow,
} from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import {
  DriverPageLink,
  EntityLink,
  PillTabs,
  ScopedLink,
  showApiErrorToast,
  toolbarDropdownTriggerClass,
  type PillTabItem,
} from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { DataGridTable, type ColumnDef, type RowData } from "@/shared/ui/data-grid-table";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconChevronDown, IconInfoCircle } from "@/shared/ui/icons";

import {
  useRecordDisputesQuery,
  useRecordInspectionsQuery,
  useRecordViolationsQuery,
  useRequestPreventabilityMutation,
} from "../hooks/use-sms-record";
import {
  cpdpChip,
  crashAction,
  crashPlace,
  crashSeverityLabel,
  crashSummaryCards,
  disputeChip,
  disputeHref,
  recordDay,
} from "../lib/record-display";
import { RecordChipLink, RecordChipPill, RecordPill, TextButton } from "./record-bits";

type RecordTab = "inspections" | "crashes" | "violations" | "disputes";
type InspectionFilter = "all" | "clean" | "violations" | "oos";

/** The link to a record's full Safety board, in the grid's toolbar. */
function BoardLink({ href, label }: { href: string; label: string }) {
  return (
    <ScopedLink
      href={href}
      className="flex h-9 items-center px-2 text-sm/5 font-medium text-primary hover:underline"
    >
      {label}
    </ScopedLink>
  );
}

const muted = <span className="text-label-tertiary">—</span>;

const isPresent = <T,>(value: T | null | undefined): value is T => value != null;

/**
 * The 24-month record behind the figures, as one tabbed list: Inspections /
 * Crashes / Violations / Disputes. Each is the app's `DataGridTable`, newest
 * first, loading the next page as it scrolls, with a skeleton while a tab or
 * a filter loads, rows opening the record's own page and the full Safety
 * board one click away. Crashes also carry their preventability: the review
 * state, the dispute a crash is in, or "Request review". Only the open tab
 * fetches (the disputes count asks the list itself).
 */
export function RecordsCard({ overview }: { overview: SmsOverviewResponse }) {
  const canReadDisputes = useCan(PERMISSIONS.DATAQS_READ);
  const [tab, setTab] = useState<RecordTab>("inspections");
  const crashes = useMemo(
    () => (overview.crash_rows ?? []).filter((row) => row.in_sms_window !== false),
    [overview.crash_rows],
  );
  // The tab counts what the tab lists: `overview.disputes` counts DataQs requests
  // (a draft request is not a dispute), so the badge reads the disputes list's own
  // total — the same query the tab draws, so opening it costs nothing more.
  const disputes = useRecordDisputesQuery(canReadDisputes);
  const disputesTotal = disputes.data?.pages[0]?.meta?.total ?? undefined;

  const tabs: PillTabItem<RecordTab>[] = [
    { value: "inspections", label: "Inspections", count: overview.inspections?.inspections },
    { value: "crashes", label: "Crashes", count: overview.crashes?.crashes ?? crashes.length },
    { value: "violations", label: "Violations", count: overview.inspections?.violations },
    ...(canReadDisputes
      ? [{ value: "disputes" as const, label: "Disputes", count: disputesTotal }]
      : []),
  ];

  return (
    <section aria-label="Records" className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      <PillTabs
        items={tabs}
        value={tab}
        onChange={setTab}
        ariaLabel="Record type"
        className="self-start"
      />
      {tab === "inspections" ? <InspectionsTab overview={overview} /> : null}
      {tab === "crashes" ? <CrashesTab rows={crashes} overview={overview} /> : null}
      {tab === "violations" ? <ViolationsTab /> : null}
      {tab === "disputes" && canReadDisputes ? <DisputesTab query={disputes} /> : null}
    </section>
  );
}

/* ------------------------------------------------------------- inspections */

const inspectionResult = (row: InspectionListItem): { label: string; tone: SafetyTone } =>
  row.out_of_service
    ? { label: "Out of service", tone: "danger" }
    : row.violation_found
      ? { label: "Violations", tone: "warning" }
      : { label: "Clean", tone: "success" };

/** "level_2" / "2" → "Level 2". */
const levelLabel = (level: string | null | undefined): string => {
  if (!level) return "—";
  const digits = String(level).replace(/\D/g, "");
  return digits ? `Level ${digits}` : String(level);
};

const INSPECTION_FILTER_LABELS: Record<InspectionFilter, string> = {
  all: "All results",
  clean: "Clean",
  violations: "With violations",
  oos: "Out of service",
};

/** The unit an inspection names, as a link to its page: the truck, else the trailer. */
function unitCell(
  row: InspectionListItem,
  hrefs: { truck: (uuid: string) => string; trailer: (uuid: string) => string },
) {
  if (row.truck?.uuid) {
    return (
      <EntityLink href={hrefs.truck(row.truck.uuid)}>
        {row.truck.truck_number ?? "Truck"}
      </EntityLink>
    );
  }
  if (row.trailer?.uuid) {
    return (
      <EntityLink href={hrefs.trailer(row.trailer.uuid)}>
        {row.trailer.trailer_number ?? "Trailer"}
      </EntityLink>
    );
  }
  return muted;
}

const inspectionColumns = (hrefs: {
  truck: (uuid: string) => string;
  trailer: (uuid: string) => string;
}): ColumnDef<InspectionListItem>[] => [
  {
    id: "date",
    header: "Date",
    cell: ({ row }) => recordDay(row.original.inspection_date) || "—",
    size: 130,
  },
  {
    id: "report",
    header: "Report",
    cell: ({ row }) => (
      <EntityLink
        href={`/safety/inspection/${row.original.uuid}`}
        className="font-mono text-[13px]"
      >
        {row.original.report_number ?? "Inspection"}
      </EntityLink>
    ),
    size: 170,
  },
  { id: "state", header: "State", cell: ({ row }) => row.original.state ?? "—", size: 80 },
  {
    id: "level",
    header: "Level",
    cell: ({ row }) => levelLabel(row.original.inspection_level),
    size: 100,
  },
  {
    id: "driver",
    header: "Driver",
    cell: ({ row }) =>
      row.original.first_driver ? (
        <DriverPageLink
          driverUuid={row.original.first_driver.uuid}
          name={row.original.first_driver.full_name ?? "Driver"}
        />
      ) : (
        muted
      ),
    size: 220,
  },
  {
    id: "unit",
    header: "Unit",
    cell: ({ row }) => unitCell(row.original, hrefs),
    size: 130,
  },
  {
    id: "result",
    header: "Result",
    cell: ({ row }) => {
      const result = inspectionResult(row.original);
      return <RecordPill tone={result.tone}>{result.label}</RecordPill>;
    },
    size: 150,
  },
];

function InspectionsTab({ overview }: { overview: SmsOverviewResponse }) {
  const [filter, setFilter] = useState<InspectionFilter>("all");
  const { truckPageHref, trailerPageHref } = useEntityDetailUrlOpeners();
  const columns = useMemo(
    () => inspectionColumns({ truck: truckPageHref, trailer: trailerPageHref }),
    [truckPageHref, trailerPageHref],
  );
  const s = overview.inspections;
  const query = useRecordInspectionsQuery({
    windowStart: s?.window_start ?? null,
    result: filter === "all" ? null : filter,
  });
  const rows = useMemo(
    () => (query.data?.pages.flatMap((page) => page.items) ?? []).filter(isPresent),
    [query.data],
  );
  const counts: Record<InspectionFilter, number | undefined> = {
    all: s?.inspections,
    clean: s?.clean_inspections,
    violations: s?.with_violations,
    oos: s?.with_out_of_service,
  };

  if (query.isError && !query.data) {
    return (
      <CompactErrorFallback
        message="Couldn't load these inspections."
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <RecordsGrid
      tableId="sms-records-inspections"
      columns={columns}
      rows={rows}
      getRowId={(row) => row.uuid}
      query={query}
      empty="No inspections in this window."
      left={
        <Select value={filter} onValueChange={(value) => setFilter(value as InspectionFilter)}>
          <SelectTrigger
            aria-label="Filter by result"
            icon={IconChevronDown}
            className={toolbarDropdownTriggerClass}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(INSPECTION_FILTER_LABELS) as InspectionFilter[]).map((value) => (
              <SelectItem
                key={value}
                value={value}
                trailing={
                  counts[value] === undefined ? null : (
                    <span className="ms-auto ps-3 text-label-secondary tabular-nums">
                      {counts[value]}
                    </span>
                  )
                }
              >
                {INSPECTION_FILTER_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
      end={<BoardLink href="/safety/inspection" label="Open Inspections" />}
    />
  );
}

/* ----------------------------------------------------------------- crashes */

function crashColumns(hideReason: boolean): ColumnDef<CompanyCrashRow>[] {
  return [
    {
      id: "date",
      header: "Date",
      cell: ({ row }) => recordDay(row.original.crash_date) || "—",
      size: 130,
    },
    {
      id: "report",
      header: "Report",
      cell: ({ row }) =>
        row.original.crash_uuid ? (
          <EntityLink
            href={`/safety/crashes/${row.original.crash_uuid}`}
            className="font-mono text-[13px]"
          >
            {row.original.report_number ?? "Crash"}
          </EntityLink>
        ) : (
          <span className="font-mono text-[13px]">{row.original.report_number ?? "—"}</span>
        ),
      size: 160,
    },
    { id: "place", header: "Place", cell: ({ row }) => crashPlace(row.original) || "—", size: 260 },
    {
      id: "type",
      header: "Type",
      cell: ({ row }) => crashSeverityLabel(row.original),
      size: 110,
    },
    {
      id: "preventability",
      header: "Preventability",
      cell: ({ row }) => <PreventabilityCell row={row.original} hideReason={hideReason} />,
      size: 320,
    },
  ];
}

function CrashesTab({
  rows,
  overview,
}: {
  rows: readonly CompanyCrashRow[];
  overview: SmsOverviewResponse;
}) {
  const canWrite = useCan(PERMISSIONS.DATAQS_WRITE);
  const stats = crashSummaryCards(overview.crashes);
  // A reason every unreviewable crash shares is said once, over the list.
  const reasons = new Set(
    rows
      .map((row) => crashAction(row, canWrite))
      .flatMap((action) => (action.kind === "none" && action.reason ? [action.reason] : [])),
  );
  const sharedReason = reasons.size === 1 ? [...reasons][0]! : null;
  const columns = useMemo(() => crashColumns(sharedReason !== null), [sharedReason]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <dl className="grid grid-cols-2 rounded-xl border border-line sm:grid-cols-4 sm:divide-x sm:divide-line">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col gap-0.5 px-4 py-2.5">
            <dt className="text-xs/4 text-label-secondary">{stat.label}</dt>
            <dd className="text-lg/6 font-semibold text-label tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-1 text-[13px]/5 text-label-secondary">
        <p>
          Reportable crashes in the last 24 months. Crashes FMCSA finds not preventable stay listed
          but are left out of the Crash Indicator.
        </p>
        {sharedReason ? (
          <p className="flex items-start gap-1.5">
            <IconInfoCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-label-tertiary" />
            {sharedReason}
          </p>
        ) : null}
      </div>
      <RecordsGrid
        tableId="sms-records-crashes"
        columns={columns}
        rows={rows as CompanyCrashRow[]}
        getRowId={(row) => String(row.crash_id)}
        empty="No reportable crashes in the last 24 months."
        end={<BoardLink href="/safety/crashes" label="Open Crashes" />}
      />
    </div>
  );
}

/**
 * A crash's preventability: "Not preventable" once FMCSA found it so, else the
 * review state, then the dispute it is in, "Request review" (`POST
 * /crashes/{uuid}/dataqs-draft`, which opens the crash's dispute) or why not.
 */
function PreventabilityCell({ row, hideReason }: { row: CompanyCrashRow; hideReason: boolean }) {
  const scopeKey = useScopeKey();
  const canWrite = useCan(PERMISSIONS.DATAQS_WRITE);
  const request = useRequestPreventabilityMutation();
  const action = crashAction(row, canWrite);

  const onRequest = async (crashUuid: string) => {
    try {
      await request.mutateAsync(crashUuid);
    } catch (error) {
      logger.captureException(error, { source: "sms-record/request-preventability" });
      showApiErrorToast(error, "Couldn’t request the preventability review.");
    }
  };

  return (
    <span className="flex flex-wrap items-center gap-2">
      {row.not_preventable ? (
        <RecordChipPill chip={{ label: "Not preventable", tone: "success" }} />
      ) : (
        <RecordChipPill chip={cpdpChip(row.cpdp_status)} />
      )}
      {action.kind === "dispute" ? (
        <RecordChipLink
          chip={disputeChip(action.dispute)}
          href={disputeHref(scopeKey, action.dispute.uuid)}
        />
      ) : action.kind === "request" ? (
        <TextButton onClick={() => void onRequest(action.crashUuid)} disabled={request.isPending}>
          {request.isPending ? <Spinner className="mr-1 inline size-3.5" /> : null}
          Request review
        </TextButton>
      ) : action.reason && !hideReason ? (
        <span className="text-xs/4 text-label-tertiary">{action.reason}</span>
      ) : null}
    </span>
  );
}

/* -------------------------------------------------------------- violations */

const violationColumns: ColumnDef<ViolationRow>[] = [
  {
    id: "date",
    header: "Date",
    cell: ({ row }) => (
      <EntityLink href={`/safety/inspection/${row.original.inspection.uuid}`}>
        {recordDay(row.original.inspection.inspection_date) || "Inspection"}
      </EntityLink>
    ),
    size: 130,
  },
  {
    id: "driver",
    header: "Driver",
    cell: ({ row }) =>
      row.original.driver ? (
        <DriverPageLink
          driverUuid={row.original.driver.uuid}
          name={row.original.driver.name ?? "Driver"}
        />
      ) : (
        <span className="text-label-tertiary">{row.original.unit_label || "—"}</span>
      ),
    size: 200,
  },
  {
    id: "code",
    header: "Code",
    cell: ({ row }) => (
      <span className="flex items-center gap-2 font-mono text-[13px]">
        {row.original.code}
        {row.original.out_of_service ? <RecordPill tone="danger">OOS</RecordPill> : null}
      </span>
    ),
    size: 180,
  },
  {
    id: "description",
    header: "Description",
    cell: ({ row }) => (
      <span className="truncate text-label-secondary" title={row.original.description ?? ""}>
        {row.original.description ?? ""}
      </span>
    ),
    size: 380,
  },
  {
    id: "category",
    header: "Category",
    cell: ({ row }) => row.original.basic_name ?? safetyBasicMeta(row.original.basic).shortName,
    size: 170,
  },
  {
    id: "points",
    header: "Points",
    cell: ({ row }) => <span className="font-mono tabular-nums">{row.original.points_today}</span>,
    size: 90,
  },
];

function ViolationsTab() {
  const query = useRecordViolationsQuery();
  const rows = useMemo(
    () => query.data?.pages.flatMap((page) => page.items as ViolationRow[]) ?? [],
    [query.data],
  );

  if (query.isError && !query.data) {
    return (
      <CompactErrorFallback
        message="Couldn't load these violations."
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <RecordsGrid
      tableId="sms-records-violations"
      columns={violationColumns}
      rows={rows}
      getRowId={(row) => row.uuid}
      query={query}
      empty="No violations in the last 24 months."
      end={<BoardLink href="/safety/violations" label="Open Violations" />}
    />
  );
}

/* ---------------------------------------------------------------- disputes */

/** The card's `status` → the status_label pill's tone (Disputes board's closed colours). */
const disputeCardTone = (row: Pick<DisputeCard, "status">): SafetyTone =>
  disputeChip({ uuid: "", number: null, kind: null, title: null, status: row.status }).tone;

const disputeColumns: ColumnDef<DisputeCard>[] = [
  {
    id: "opened",
    header: "Opened",
    cell: ({ row }) => recordDay(row.original.opened_at.slice(0, 10)) || "—",
    size: 130,
  },
  {
    id: "number",
    header: "Number",
    cell: ({ row }) => (
      <EntityLink href={`/safety/disputes/${row.original.uuid}`} className="font-mono text-[13px]">
        {row.original.number}
      </EntityLink>
    ),
    size: 150,
  },
  {
    id: "dispute",
    header: "Dispute",
    cell: ({ row }) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{row.original.title}</span>
        <span className="truncate text-xs text-label-tertiary">{row.original.record.line}</span>
      </span>
    ),
    size: 420,
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => (
      <RecordPill tone={disputeCardTone(row.original)}>{row.original.status_label}</RecordPill>
    ),
    size: 200,
  },
];

function DisputesTab({ query }: { query: ReturnType<typeof useRecordDisputesQuery> }) {
  const rows = useMemo(
    () => (query.data?.pages.flatMap((page) => page.items) ?? []).filter(isPresent),
    [query.data],
  );

  if (query.isError && !query.data) {
    return (
      <CompactErrorFallback
        message="Couldn't load these disputes."
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <RecordsGrid
      tableId="sms-records-disputes"
      columns={disputeColumns}
      rows={rows}
      getRowId={(row) => row.uuid}
      query={query}
      empty="No disputes yet."
      end={<BoardLink href="/safety/disputes?tab=all" label="Open Disputes" />}
    />
  );
}

/* ------------------------------------------------------------- shared grid */

interface PagedQuery {
  isPending: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
}

/**
 * One records table: the list-table standard (`toolbarVariant="bar"`, flush),
 * sized to its rows and scrolling inside once they outgrow the page, the
 * skeleton while its first page loads, the next page near the end.
 */
function RecordsGrid<T extends RowData>({
  tableId,
  columns,
  rows,
  getRowId,
  query,
  empty,
  left,
  end,
}: {
  tableId: string;
  columns: ColumnDef<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  /** Absent for a list that arrives whole (the crashes). */
  query?: PagedQuery;
  empty: string;
  left?: React.ReactNode;
  end?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[320px] flex-1 flex-col">
      <DataGridTable
        tableId={tableId}
        toolbarVariant="bar"
        flushToolbar
        compactLayout
        autoHeight
        columns={columns}
        data={rows}
        getRowId={(row) => getRowId(row)}
        isLoading={query?.isPending ?? false}
        fetchNextPage={query ? () => void query.fetchNextPage() : undefined}
        hasNextPage={query?.hasNextPage ?? false}
        isFetchingNextPage={query?.isFetchingNextPage ?? false}
        // The bar toolbar keeps 12px over itself for a table that opens a page; here
        // it hangs under the record tabs, which already space it.
        renderToolbar={(toolbar) => <div className="-mt-3">{toolbar}</div>}
        renderToolbarLeft={left ? () => left : undefined}
        renderToolbarEnd={end}
        emptyState={<p className="px-3 py-6 text-sm/5 text-label-secondary">{empty}</p>}
      />
    </div>
  );
}
