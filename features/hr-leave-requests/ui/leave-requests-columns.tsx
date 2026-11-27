import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { cn } from "@/shared/lib/cn";
import { companyColumn } from "@/shared/ui";

import { formatLeaveDate, localTodayIso } from "../lib/format";
import { isLeavePastDue } from "../lib/leave-actions";
import {
  LEAVE_PHASE_CONFIG,
  LEAVE_STATUS_CONFIG,
  LEAVE_TRUCK_PLAN_LABELS,
  LEAVE_TYPE_LABELS,
} from "../model/type-config";
import type { LeaveRequestRead } from "../model/types";
import type { LeaveDialogKind } from "./actions/leave-action-dialogs";
import { LeaveRequestRowActions } from "./leave-request-row-actions";

export interface LeaveRequestColumnOptions {
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
  onOpenDialog: (kind: LeaveDialogKind, request: LeaveRequestRead) => void;
}

const PILL = "inline-flex h-5 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap";

function LeavePhaseBadge({ request }: { request: LeaveRequestRead }) {
  if (!request.phase) return <span className="text-sm text-muted-foreground">—</span>;
  if (isLeavePastDue(request, localTodayIso())) {
    return (
      <span
        className={cn(PILL, "bg-destructive/10 text-destructive")}
        title="The driver can't take loads until someone ends this leave."
      >
        Was due back {formatLeaveDate(request.end_date)}
      </span>
    );
  }
  const config = LEAVE_PHASE_CONFIG[request.phase];
  return (
    <span className={cn(PILL, config?.className ?? "bg-muted text-muted-foreground")}>
      {config?.label ?? request.phase}
    </span>
  );
}

export function getLeaveRequestColumns({
  showCompany = false,
  onOpenDialog,
}: LeaveRequestColumnOptions): ColumnDef<LeaveRequestRead>[] {
  return [
    {
      id: "driver",
      header: "Driver",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm">{row.original.driver?.full_name?.trim() || "—"}</span>
      ),
      size: 200,
      minSize: 160,
    },
    ...(showCompany ? [companyColumn<LeaveRequestRead>((row) => row.company)] : []),
    {
      id: "leave_type",
      header: "Type",
      accessorKey: "leave_type",
      cell: ({ row }) => (
        <span className="text-sm">{LEAVE_TYPE_LABELS[row.original.leave_type]}</span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "start_date",
      header: "From",
      accessorKey: "start_date",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatLeaveDate(row.original.start_date)}</span>
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "end_date",
      header: "To",
      accessorKey: "end_date",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatLeaveDate(row.original.end_date)}</span>
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "days_count",
      header: "Days",
      accessorKey: "days_count",
      cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.days_count}</span>,
      size: 90,
      minSize: 80,
    },
    {
      id: "reason",
      header: "Reason",
      accessorKey: "reason",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="block max-w-[320px] truncate text-sm text-muted-foreground">
          {row.original.reason_hidden ? "Hidden" : row.original.reason?.trim() || "—"}
        </span>
      ),
      size: 280,
      minSize: 180,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => {
        const config = LEAVE_STATUS_CONFIG[row.original.status];
        return (
          <span
            className={cn(
              "inline-flex h-5 items-center rounded-full px-2 text-xs font-medium",
              config.className,
            )}
          >
            {config.label}
          </span>
        );
      },
      size: 120,
      minSize: 100,
    },
    {
      id: "phase",
      header: "Phase",
      enableSorting: false,
      cell: ({ row }) => <LeavePhaseBadge request={row.original} />,
      size: 190,
      minSize: 110,
    },
    {
      id: "returned_on",
      header: "Returned",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatLeaveDate(row.original.returned_on)}</span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "truck_plan",
      header: "Truck plan",
      enableSorting: false,
      cell: ({ row }) => {
        const plan = row.original.truck_plan;
        return (
          <span className="text-sm">{plan ? (LEAVE_TRUCK_PLAN_LABELS[plan] ?? plan) : "—"}</span>
        );
      },
      size: 170,
      minSize: 130,
    },
    {
      id: "requested_by",
      header: "Requested by",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm">{row.original.requested_by?.full_name?.trim() || "—"}</span>
      ),
      size: 180,
      minSize: 150,
    },
    {
      id: "created_at",
      header: "Submitted",
      accessorKey: "created_at",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatLeaveDate(row.original.created_at)}</span>
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <LeaveRequestRowActions request={row.original} onOpenDialog={onOpenDialog} />
      ),
      size: 150,
      minSize: 120,
    },
  ];
}
