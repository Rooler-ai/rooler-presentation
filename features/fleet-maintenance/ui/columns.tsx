import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Archive, ArchiveRestore, CircleCheck, Pencil } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Badge } from "@/shared/ui/components/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { COMPANY_COLUMN_ID, COMPANY_SORT_FIELD, companyColumn, StatusBadge } from "@/shared/ui";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";
import { cn } from "@/shared/lib/cn";

import { getDisplayStatusInfo } from "../model/display-status-config";
import type { MaintenanceRow } from "../model/maintenance-row";

export interface MaintenanceColumnActions {
  /** `maintenance:update` — Mark serviced / Archive stay visible but inert without it. */
  canUpdate: boolean;
  onOpen: (id: string) => void;
  onComplete: (id: string) => void;
  onToggleArchive: (id: string, archived: boolean) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

/** column.id → backend sort field (intersected with query-config.sortable). */
export const MAINTENANCE_SORT_FIELDS: SortFieldMap = {
  number: "maintenance_number",
  [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD,
  title: "title",
  nextDueDate: "next_due_date",
  displayStatus: "display_status",
  lastServiceDate: "last_service",
  createdAt: "created_at",
};

const mutedText = "text-muted-foreground text-sm";

export function getMaintenanceColumns(
  actions: MaintenanceColumnActions,
): ColumnDef<MaintenanceRow>[] {
  return [
    {
      id: "number",
      header: "#",
      accessorKey: "number",
      cell: ({ row }) => (
        <button
          type="button"
          className="text-sm font-medium text-primary hover:underline"
          onClick={() => actions.onOpen(row.original.id)}
        >
          {row.getValue("number")}
        </button>
      ),
      size: 90,
      minSize: 70,
      enableHiding: false,
    },
    ...(actions.showCompany ? [companyColumn<MaintenanceRow>((row) => row.company)] : []),
    {
      id: "type",
      header: "Type",
      accessorKey: "type",
      cell: ({ row }) => <span className="text-sm">{row.getValue("type")}</span>,
      size: 100,
      minSize: 80,
    },
    {
      id: "title",
      header: "Title",
      accessorKey: "title",
      cell: ({ row }) => (
        <button
          type="button"
          className="truncate text-left text-sm font-medium hover:underline"
          onClick={() => actions.onOpen(row.original.id)}
        >
          {row.getValue("title")}
        </button>
      ),
      size: 220,
      minSize: 160,
    },
    {
      id: "truckNumber",
      header: "Truck #",
      accessorKey: "truckNumber",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{row.getValue("truckNumber")}</span>,
      size: 110,
      minSize: 90,
    },
    {
      id: "trailerNumber",
      header: "Trailer #",
      accessorKey: "trailerNumber",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{row.getValue("trailerNumber")}</span>,
      size: 110,
      minSize: 90,
    },
    {
      id: "procedureName",
      header: "Procedure",
      accessorKey: "procedureName",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{row.getValue("procedureName")}</span>,
      size: 180,
      minSize: 140,
    },
    {
      id: "nextDueDate",
      header: "Next Due",
      accessorKey: "nextDueDate",
      cell: ({ row }) => <span className={mutedText}>{row.getValue("nextDueDate")}</span>,
      size: 130,
      minSize: 110,
    },
    {
      id: "daysUntilDue",
      header: "Due In",
      accessorKey: "daysUntilDue",
      enableSorting: false,
      cell: ({ row }) => <span className={mutedText}>{row.getValue("daysUntilDue")}</span>,
      size: 140,
      minSize: 110,
    },
    {
      id: "nextDueMiles",
      header: "Next Due Miles",
      accessorKey: "nextDueMiles",
      enableSorting: false,
      cell: ({ row }) => <span className={mutedText}>{row.getValue("nextDueMiles")}</span>,
      size: 140,
      minSize: 110,
    },
    {
      id: "displayStatus",
      header: "Status",
      accessorKey: "displayStatus",
      cell: ({ row }) => {
        const info = getDisplayStatusInfo(row.original.displayStatus);
        return info ? (
          <StatusBadge label={info.label} color={info.color} />
        ) : (
          <span className={mutedText}>—</span>
        );
      },
      size: 140,
      minSize: 120,
    },
    {
      id: "assigneeName",
      header: "Assignee",
      accessorKey: "assigneeName",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{row.getValue("assigneeName")}</span>,
      size: 150,
      minSize: 120,
    },
    {
      id: "departmentName",
      header: "Department",
      accessorKey: "departmentName",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{row.getValue("departmentName")}</span>,
      size: 150,
      minSize: 120,
    },
    {
      id: "lastServiceDate",
      header: "Last Service",
      accessorKey: "lastServiceDate",
      cell: ({ row }) => <span className={mutedText}>{row.getValue("lastServiceDate")}</span>,
      size: 130,
      minSize: 110,
    },
    {
      id: "isActive",
      header: "Active",
      accessorKey: "isActive",
      enableSorting: false,
      cell: ({ row }) =>
        row.original.isActive ? (
          <Badge variant="secondary">Active</Badge>
        ) : (
          <Badge variant="outline" className="text-muted-foreground">
            Inactive
          </Badge>
        ),
      size: 100,
      minSize: 90,
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const { id, isArchived } = row.original;
        return (
          <div className="flex items-center gap-0.5">
            <IconAction
              label="Mark serviced"
              onClick={() => actions.onComplete(id)}
              icon={<CircleCheck className="h-4 w-4" />}
              className="hover:text-emerald-600"
              disabled={!actions.canUpdate}
            />
            <IconAction
              label={isArchived ? "Unarchive" : "Archive"}
              onClick={() => actions.onToggleArchive(id, !isArchived)}
              disabled={!actions.canUpdate}
              icon={
                isArchived ? (
                  <ArchiveRestore className="h-4 w-4" />
                ) : (
                  <Archive className="h-4 w-4" />
                )
              }
            />
            <IconAction
              label="Edit"
              onClick={() => actions.onOpen(id)}
              icon={<Pencil className="h-4 w-4" />}
            />
          </div>
        );
      },
      size: 120,
      minSize: 110,
    },
  ];
}

function IconAction({
  label,
  onClick,
  icon,
  className,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn("h-7 w-7 text-muted-foreground", className)}
          aria-label={label}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
