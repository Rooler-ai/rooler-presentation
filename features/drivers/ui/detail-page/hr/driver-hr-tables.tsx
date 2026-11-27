"use client";

import { useMemo, type ReactNode } from "react";
import type { ColumnDef, RowData } from "@/shared/ui/data-grid-table";

import type {
  ContractStatus,
  DriverContractRead,
  DriverEmploymentRead,
  DriverRead,
  LeaveRequestRead,
  LeaveRequestStatus,
  LeaveType,
  ReferralRewardListRead,
  ReferralRewardStatus,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate as formatCalendarDate, capitalize } from "@/shared/lib/format";
import { CompanyBadge, DataGridTable } from "@/shared/ui";

import { useDriverEmploymentsQuery } from "../../../hooks/use-driver-employments-query";
import {
  useDriverContractHistoryQuery,
  useDriverLeaveRequestsQuery,
  useDriverReferralRewardsQuery,
} from "../../../hooks/use-driver-hr-records";

/* The Figma tables (1729:124288) carry placeholder settlement columns — the
   real columns below come from the actual read models instead. */

const dash = (v: string | null | undefined) => (v && v.trim() !== "" ? v : "—");

const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

const formatBonus = (amount: string | null | undefined): string => {
  const value = Number(amount);
  if (!amount || Number.isNaN(value)) return "—";
  return value.toLocaleString("en-US", { style: "currency", currency: "USD" });
};

const enumLabel = (value: string): string => {
  const words = value.replace(/_/g, " ");
  return capitalize(words);
};

function StatusPill({ label, className }: { label: string; className: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-full px-2 text-xs font-medium",
        className,
      )}
    >
      {label}
    </span>
  );
}

const CONTRACT_STATUS_CLASSES: Record<ContractStatus, string> = {
  active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  inactive: "bg-muted text-muted-foreground",
  terminated: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  expired: "bg-muted text-muted-foreground",
};

const REWARD_STATUS_CLASSES: Record<ReferralRewardStatus, string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  eligible: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  paid: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  void: "bg-muted text-muted-foreground",
};

const LEAVE_STATUS_CLASSES: Record<LeaveRequestStatus, string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  approved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  cancelled: "bg-muted text-muted-foreground",
};

const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  vacation: "Vacation",
  sick: "Sick",
  personal: "Personal",
  unpaid: "Unpaid",
  other: "Other",
};

export const indexColumn = <T extends RowData>(): ColumnDef<T> => ({
  id: "no",
  header: () => <span>No</span>,
  cell: ({ row }) => <span className="text-label-secondary">{row.index + 1}</span>,
  size: 56,
  minSize: 48,
  enableSorting: false,
  enableHiding: false,
});

export function HrTableSection<T extends RowData>({
  title,
  tableId,
  columns,
  rows,
  isLoading,
  getRowId,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  action,
  emptyState,
}: {
  title: string;
  tableId: string;
  columns: ColumnDef<T>[];
  rows: T[];
  isLoading: boolean;
  getRowId: (row: T) => string;
  /** A paged section loads its next page as the body scrolls to the end. */
  fetchNextPage?: () => void;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  /** A button right of the title ("Add review"). */
  action?: ReactNode;
  /** What an empty section says instead of the table's own line. */
  emptyState?: ReactNode;
}) {
  return (
    <section className="bg-surface p-3">
      {/* `autoHeight` grows with content and only caps at the parent — inside
          the page's unbounded scroll column that means no cap at all. The
          max-h wrapper caps each section at toolbar + header + 3 data rows
          (the Figma sample depth); past that the body scrolls. */}
      <div className="flex max-h-[224px] min-h-0 flex-col">
        <DataGridTable
          tableId={tableId}
          columns={columns}
          data={rows}
          getRowId={getRowId}
          isLoading={isLoading}
          fetchNextPage={fetchNextPage}
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          renderToolbarLeft={() => <h3 className="text-lg/6 font-semibold text-label">{title}</h3>}
          renderToolbarRight={action ? () => action : undefined}
          emptyState={emptyState}
          compactLayout
          flushToolbar
          unclippedToolbar
          autoHeight
          virtualized={false}
          estimatedRowHeight={44}
          enableUserColumnPinLeft={false}
          enableUserColumnPinRight={false}
        />
      </div>
    </section>
  );
}

export function DriverHrContractHistory({ driver }: { driver: DriverRead }) {
  const { data = [], isLoading } = useDriverContractHistoryQuery(driver.uuid);

  const columns = useMemo<ColumnDef<DriverContractRead>[]>(
    () => [
      indexColumn<DriverContractRead>(),
      {
        id: "contract_number",
        header: () => <span>Contract #</span>,
        cell: ({ row }) => (
          <span className="font-medium">{dash(row.original.contract_number)}</span>
        ),
        size: 160,
        minSize: 120,
        enableSorting: false,
      },
      {
        id: "contract_type",
        header: () => <span>Type</span>,
        cell: ({ row }) => <span>{enumLabel(row.original.contract_type)}</span>,
        size: 170,
        minSize: 130,
        enableSorting: false,
      },
      {
        id: "payment",
        header: () => <span>Payment</span>,
        cell: ({ row }) => <span>{dash(row.original.payment_description)}</span>,
        size: 180,
        minSize: 130,
        enableSorting: false,
      },
      {
        id: "status",
        header: () => <span>Status</span>,
        cell: ({ row }) => (
          <StatusPill
            label={enumLabel(row.original.status)}
            className={CONTRACT_STATUS_CLASSES[row.original.status]}
          />
        ),
        size: 120,
        minSize: 100,
        enableSorting: false,
      },
      {
        id: "start",
        header: () => <span>Start</span>,
        cell: ({ row }) => <span>{formatDate(row.original.contract_start_date)}</span>,
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
      {
        id: "end",
        header: () => <span>End</span>,
        cell: ({ row }) => <span>{formatDate(row.original.contract_end_date)}</span>,
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
    ],
    [],
  );

  return (
    <HrTableSection
      title="Contract history"
      tableId={`driver-hr-contracts-${driver.uuid}`}
      columns={columns}
      rows={data}
      isLoading={isLoading}
      getRowId={(row) => row.uuid}
    />
  );
}

/**
 * Referral rewards where this *user* is the referrer — keyed by user, not
 * driver, so the vendor HR tab (Figma 4081:91273) mounts it too.
 */
export function HrReferralsTable({
  userUuid,
  tableId,
}: {
  userUuid: string | null | undefined;
  /** Saved-layout slot — one per host record. */
  tableId: string;
}) {
  const { data = [], isLoading } = useDriverReferralRewardsQuery(userUuid);

  const columns = useMemo<ColumnDef<ReferralRewardListRead>[]>(
    () => [
      indexColumn<ReferralRewardListRead>(),
      {
        id: "candidate",
        header: () => <span>Candidate</span>,
        cell: ({ row }) => (
          <span className="font-medium">{dash(row.original.candidate?.full_name)}</span>
        ),
        size: 200,
        minSize: 150,
        enableSorting: false,
      },
      {
        id: "status",
        header: () => <span>Status</span>,
        cell: ({ row }) => (
          <StatusPill
            label={enumLabel(row.original.status)}
            className={REWARD_STATUS_CLASSES[row.original.status]}
          />
        ),
        size: 120,
        minSize: 100,
        enableSorting: false,
      },
      {
        id: "bonus",
        header: () => <span>Bonus</span>,
        cell: ({ row }) => (
          <span className="tabular-nums">{formatBonus(row.original.bonus_amount)}</span>
        ),
        size: 120,
        minSize: 100,
        enableSorting: false,
      },
      {
        id: "note",
        header: () => <span>Note</span>,
        cell: ({ row }) => (
          <span className="block max-w-[320px] truncate text-label-secondary">
            {dash(row.original.eligibility_note)}
          </span>
        ),
        size: 260,
        minSize: 160,
        enableSorting: false,
      },
      {
        id: "paid_at",
        header: () => <span>Paid</span>,
        cell: ({ row }) => <span>{formatDate(row.original.paid_at)}</span>,
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
      {
        id: "created_at",
        header: () => <span>Created</span>,
        cell: ({ row }) => <span>{formatDate(row.original.created_at)}</span>,
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
    ],
    [],
  );

  return (
    <HrTableSection
      title="Referrals"
      tableId={tableId}
      columns={columns}
      rows={data}
      isLoading={isLoading}
      getRowId={(row) => row.uuid}
    />
  );
}

export function DriverHrLeaveRequests({ driver }: { driver: DriverRead }) {
  const { data = [], isLoading } = useDriverLeaveRequestsQuery(driver.uuid);

  const columns = useMemo<ColumnDef<LeaveRequestRead>[]>(
    () => [
      indexColumn<LeaveRequestRead>(),
      {
        id: "leave_type",
        header: () => <span>Type</span>,
        cell: ({ row }) => (
          <span className="font-medium">{LEAVE_TYPE_LABELS[row.original.leave_type]}</span>
        ),
        size: 130,
        minSize: 100,
        enableSorting: false,
      },
      {
        id: "start_date",
        header: () => <span>From</span>,
        cell: ({ row }) => <span>{formatDate(row.original.start_date)}</span>,
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
      {
        id: "end_date",
        header: () => <span>To</span>,
        cell: ({ row }) => <span>{formatDate(row.original.end_date)}</span>,
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
      {
        id: "days",
        header: () => <span>Days</span>,
        cell: ({ row }) => <span className="tabular-nums">{row.original.days_count}</span>,
        size: 90,
        minSize: 70,
        enableSorting: false,
      },
      {
        id: "status",
        header: () => <span>Status</span>,
        cell: ({ row }) => (
          <StatusPill
            label={enumLabel(row.original.status)}
            className={LEAVE_STATUS_CLASSES[row.original.status]}
          />
        ),
        size: 120,
        minSize: 100,
        enableSorting: false,
      },
      {
        id: "reason",
        header: () => <span>Reason</span>,
        cell: ({ row }) => (
          <span className="block max-w-[320px] truncate text-label-secondary">
            {dash(row.original.reason)}
          </span>
        ),
        size: 260,
        minSize: 160,
        enableSorting: false,
      },
    ],
    [],
  );

  return (
    <HrTableSection
      title="Leave request"
      tableId={`driver-hr-leave-${driver.uuid}`}
      columns={columns}
      rows={data}
      isLoading={isLoading}
      getRowId={(row) => row.uuid}
    />
  );
}

/** The stint's terms in one line — only the ones that are on, so a plain stint reads short. */
export const employmentTermsSummary = (row: DriverEmploymentRead): string => {
  const parts: string[] = [];
  if (row.payment_allocation !== null && row.payment_allocation !== undefined) {
    parts.push(`Pay split ${row.payment_allocation}%`);
  }
  if (row.local_driver) parts.push("Local");
  if (row.show_trip_rates) parts.push("Trip rates");
  if (row.show_loaded_miles) parts.push("Loaded miles");
  if (row.show_empty_miles) parts.push("Empty miles");
  if (row.attach_rc_on_dispatch) parts.push("RC on dispatch");
  return parts.length > 0 ? parts.join(" · ") : "—";
};

/**
 * The driver's stints at companies (`GET /drivers/{uuid}/employments`) — the
 * company-level employment, distinct from the contracts above. Filtered by
 * ACCESS, not by the selection, so it also renders on a driver page whose
 * detail is a 404 (the driver moved to a company that is not selected). Keyed
 * by the route's uuid, not the record, for that reason. Its dates are
 * calendar days, formatted without the UTC shift (`formatCalendarDate`).
 */
export function DriverEmploymentsTable({ driverUuid }: { driverUuid: string }) {
  const { rows, isLoading, fetchNextPage, hasNext, isFetchingNextPage } =
    useDriverEmploymentsQuery(driverUuid);

  const columns = useMemo<ColumnDef<DriverEmploymentRead>[]>(
    () => [
      indexColumn<DriverEmploymentRead>(),
      {
        id: "company",
        header: () => <span>Company</span>,
        cell: ({ row }) => <CompanyBadge company={row.original.company} />,
        size: 200,
        minSize: 150,
        enableSorting: false,
      },
      {
        id: "started_on",
        header: () => <span>Started</span>,
        cell: ({ row }) => <span>{formatCalendarDate(row.original.started_on)}</span>,
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
      {
        id: "ended_on",
        header: () => <span>Ended</span>,
        cell: ({ row }) =>
          row.original.ended_on ? (
            <span>{formatCalendarDate(row.original.ended_on)}</span>
          ) : (
            <span className="font-medium text-label">Present</span>
          ),
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
      {
        id: "end_reason",
        header: () => <span>Reason</span>,
        cell: ({ row }) => (
          <span className="block max-w-[240px] truncate text-label-secondary">
            {dash(row.original.end_reason)}
          </span>
        ),
        size: 180,
        minSize: 130,
        enableSorting: false,
      },
      {
        id: "terms",
        header: () => <span>Terms</span>,
        cell: ({ row }) => {
          const summary = employmentTermsSummary(row.original);
          return (
            <span className="block max-w-[320px] truncate" title={summary}>
              {summary}
            </span>
          );
        },
        size: 260,
        minSize: 160,
        enableSorting: false,
      },
      {
        id: "by",
        header: () => <span>By</span>,
        cell: ({ row }) => {
          const started = row.original.started_by?.name?.trim();
          const ended = row.original.ended_by?.name?.trim();
          return (
            <span className="block max-w-[240px] truncate text-label-secondary">
              {ended && ended !== started ? `${dash(started)} → ${ended}` : dash(started)}
            </span>
          );
        },
        size: 200,
        minSize: 140,
        enableSorting: false,
      },
    ],
    [],
  );

  return (
    <HrTableSection
      title="Employments"
      tableId={`driver-hr-employments-${driverUuid}`}
      columns={columns}
      rows={rows}
      isLoading={isLoading}
      getRowId={(row) => row.uuid}
      fetchNextPage={() => void fetchNextPage()}
      hasNextPage={hasNext}
      isFetchingNextPage={isFetchingNextPage}
    />
  );
}
