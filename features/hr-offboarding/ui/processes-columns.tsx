import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { CellActions, companyColumn } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { formatDate as formatDateOnly } from "@/shared/lib/format";

import { rehireEligibilityLabel, separationKindLabel } from "../model/separation";
import type { OffboardingProcessListRead } from "../model/types";
import { ProcessStatusBadge } from "./process-status-badge";

export interface ProcessColumnActions {
  onOpen: (process: OffboardingProcessListRead) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

export function getProcessColumns(
  actions: ProcessColumnActions,
): ColumnDef<OffboardingProcessListRead>[] {
  return [
    {
      id: "driver",
      header: "Driver",
      enableSorting: false,
      cell: ({ row }) => {
        const name = row.original.driver?.full_name?.trim() || "—";
        return (
          <div className="group/cell relative flex w-full min-w-0 items-center pr-2">
            <div className="flex flex-col">
              <span className="truncate text-sm font-medium">{name}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Driver
              </span>
            </div>
            <CellActions onOpen={() => actions.onOpen(row.original)} openAriaLabel="Open process" />
          </div>
        );
      },
      size: 220,
      minSize: 180,
    },
    ...(actions.showCompany
      ? [companyColumn<OffboardingProcessListRead>((row) => row.company)]
      : []),
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => <ProcessStatusBadge status={row.original.status} />,
      size: 140,
      minSize: 120,
    },
    {
      id: "reason",
      header: "Reason",
      enableSorting: false,
      // Reads null when the reason category was deleted after the fact — not a
      // data bug, just a dropped catalog entry.
      cell: ({ row }) => (
        <span className="truncate text-sm">{row.original.reason?.name ?? "—"}</span>
      ),
      size: 160,
      minSize: 120,
    },
    {
      id: "effective_on",
      header: "Last working day",
      accessorKey: "effective_on",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatDateOnly(row.original.effective_on)}</span>
      ),
      size: 150,
      minSize: 120,
    },
    {
      id: "contract_ended_at",
      header: "Contract",
      accessorKey: "contract_ended_at",
      cell: ({ row }) => {
        const endedAt = row.original.contract_ended_at;
        return (
          <span className="text-sm tabular-nums">
            {endedAt ? `Ended ${formatDate(endedAt)}` : "Still working"}
          </span>
        );
      },
      size: 160,
      minSize: 120,
    },
    {
      id: "separation_kind",
      header: "Kind",
      accessorKey: "separation_kind",
      cell: ({ row }) => (
        <span className="truncate text-sm">
          {separationKindLabel(row.original.separation_kind)}
        </span>
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "rehire_eligibility",
      header: "Re-hire",
      accessorKey: "rehire_eligibility",
      cell: ({ row }) => (
        <span className="truncate text-sm">
          {rehireEligibilityLabel(row.original.rehire_eligibility)}
        </span>
      ),
      size: 180,
      minSize: 130,
    },
    {
      id: "current_stage",
      header: "Current stage",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="truncate text-sm">{row.original.current_stage_title ?? "—"}</span>
      ),
      size: 200,
      minSize: 160,
    },
    {
      id: "progress",
      header: "Progress",
      accessorKey: "completion_percentage",
      cell: ({ row }) => {
        const pct = Math.max(0, Math.min(100, row.original.completion_percentage ?? 0));
        const done = row.original.completed_tasks;
        const total = row.original.total_tasks;
        return (
          <div className="flex w-full flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
              <span>
                <span className="text-foreground">{done}</span>/<span>{total}</span> tasks
              </span>
              <span>{pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  pct === 100 ? "bg-emerald-500" : "bg-blue-500",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
      size: 180,
      minSize: 140,
    },
    {
      id: "started_at",
      header: "Started",
      accessorKey: "started_at",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatDate(row.original.started_at)}</span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "completed_at",
      header: "Completed",
      accessorKey: "completed_at",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatDate(row.original.completed_at)}</span>
      ),
      size: 130,
      minSize: 110,
    },
  ];
}
