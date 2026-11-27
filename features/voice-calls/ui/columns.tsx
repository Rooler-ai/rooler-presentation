import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { ArrowDownLeft, ArrowUpRight, Headphones } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { TableStatusDot } from "@/shared/ui/table-cells";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { cn } from "@/shared/lib/cn";

import type { CallRow } from "../model/call-row";
import { CallOwnerCell } from "./call-owner-cell";
import {
  CALL_ORIGIN_LABEL,
  CALL_ORIGIN_TEXT_CLASS,
  getCallStatusInfo,
} from "@/entities/voice-assistant";
import { companyColumn, OutlineStatusBadge } from "@/shared/ui";

const mutedText = "text-muted-foreground text-sm";

export interface CallColumnsOptions {
  /**
   * Add the Company column — only while the selection spans several companies
   * (`useShowCompanyColumn()`); a call with no company reads "Organization".
   */
  showCompany?: boolean;
}

export function getCallColumns({
  showCompany = false,
}: CallColumnsOptions = {}): ColumnDef<CallRow>[] {
  return [
    {
      id: "toNumber",
      header: "To",
      accessorKey: "toNumber",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-1.5">
          <span className="font-mono text-sm font-medium">{row.original.toNumber}</span>
          {row.original.recordingAvailable ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Headphones
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                  aria-label="Recording available"
                />
              </TooltipTrigger>
              <TooltipContent>Recording available</TooltipContent>
            </Tooltip>
          ) : null}
        </span>
      ),
      size: 200,
      minSize: 160,
      enableHiding: false,
    },
    {
      id: "direction",
      header: "Dir",
      accessorKey: "direction",
      enableSorting: false,
      cell: ({ row }) => {
        const d = row.original.direction;
        if (d === "outbound") return <ArrowUpRight className="h-4 w-4 text-blue-500" />;
        if (d === "inbound") return <ArrowDownLeft className="h-4 w-4 text-emerald-500" />;
        return <span className={mutedText}>—</span>;
      },
      size: 60,
      minSize: 50,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      enableSorting: false,
      cell: ({ row }) => {
        const info = getCallStatusInfo(row.original.status);
        return (
          <span className="inline-flex items-center gap-2">
            <TableStatusDot color={info.color} className="shrink-0" />
            <span className="text-sm">{info.label}</span>
          </span>
        );
      },
      size: 130,
      minSize: 110,
    },
    {
      id: "startedAt",
      header: "Started",
      accessorKey: "startedAt",
      cell: ({ row }) => <span className={mutedText}>{row.original.startedAt}</span>,
      size: 150,
      minSize: 130,
    },
    {
      id: "fromNumber",
      header: "From",
      accessorKey: "fromNumber",
      enableSorting: false,
      cell: ({ row }) => (
        <span className={cn(mutedText, "font-mono")}>{row.original.fromNumber}</span>
      ),
      size: 150,
      minSize: 120,
    },
    {
      id: "duration",
      header: "Duration",
      accessorKey: "duration",
      enableSorting: false,
      cell: ({ row }) => <span className={mutedText}>{row.original.duration}</span>,
      size: 100,
      minSize: 80,
    },
    {
      id: "cost",
      header: "Cost",
      accessorKey: "cost",
      enableSorting: false,
      cell: ({ row }) => <span className={cn(mutedText, "tabular-nums")}>{row.original.cost}</span>,
      size: 90,
      minSize: 70,
    },
    {
      id: "provider",
      header: "Provider",
      accessorKey: "provider",
      enableSorting: false,
      cell: ({ row }) => (
        <Badge variant="outline" className="uppercase text-[10px]">
          {row.original.provider}
        </Badge>
      ),
      size: 100,
      minSize: 80,
    },
    {
      id: "owner",
      header: "Placed for",
      accessorFn: (row) => row.owner?.name ?? "",
      enableSorting: false,
      cell: ({ row }) => (
        <CallOwnerCell owner={row.original.owner} shopName={row.original.shopName} />
      ),
      size: 220,
      minSize: 160,
    },
    ...(showCompany
      ? [
          companyColumn<CallRow>((row) => row.company, {
            empty: "organization",
          }),
        ]
      : []),
    {
      id: "origin",
      header: "Origin",
      accessorKey: "origin",
      enableSorting: false,
      cell: ({ row }) => (
        <OutlineStatusBadge
          label={CALL_ORIGIN_LABEL[row.original.origin]}
          className={CALL_ORIGIN_TEXT_CLASS[row.original.origin]}
        />
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "summary",
      header: "Summary",
      accessorKey: "summary",
      enableSorting: false,
      cell: ({ row }) => (
        <span className={cn(mutedText, "truncate")}>{row.original.summary || "—"}</span>
      ),
      size: 300,
      minSize: 200,
    },
  ];
}
