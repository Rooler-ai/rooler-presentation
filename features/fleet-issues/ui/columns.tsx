import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { ArchiveRestore, Archive, Check } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import {
  COMPANY_COLUMN_ID,
  COMPANY_SORT_FIELD,
  companyColumn,
  StatusBadge,
  HoverPrefetchLink,
} from "@/shared/ui";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";
import { cn } from "@/shared/lib/cn";

import { getDisplayStatusInfo } from "../model/display-status-config";
import type { IssueRow } from "../model/issue-row";

export interface IssueColumnActions {
  /** `issue:update` — Complete / Archive stay visible but inert without it. */
  canUpdate: boolean;
  /** Href of the task's detail page — the cells are real <HoverPrefetchLink>s now. */
  issueHref: (id: string) => string;
  onComplete: (id: string) => void;
  onToggleArchive: (id: string, archived: boolean) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

/** column.id → backend sort field (intersected with query-config.sortable). */
export const ISSUE_SORT_FIELDS: SortFieldMap = {
  issueNumber: "issue_number",
  [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD,
  type: "owner_type",
  dueDate: "due_date",
  truckNumber: "truck.truck_number",
  trailerNumber: "trailer.trailer_number",
  name: "title",
  displayStatus: "display_status",
  createdAt: "created_at",
};

const mutedText = "text-muted-foreground text-sm";

export function getIssueColumns(actions: IssueColumnActions): ColumnDef<IssueRow>[] {
  return [
    {
      id: "issueNumber",
      header: "Task #",
      accessorKey: "issueNumber",
      cell: ({ row }) => (
        // A real link, not a button: middle-clickable, and the browser shows
        // the target on hover (the pti-occurrences-columns precedent).
        <HoverPrefetchLink
          href={actions.issueHref(row.original.id)}
          className="text-sm font-medium text-primary hover:underline"
        >
          {row.getValue("issueNumber")}
        </HoverPrefetchLink>
      ),
      size: 90,
      minSize: 70,
      enableHiding: false,
    },
    ...(actions.showCompany ? [companyColumn<IssueRow>((row) => row.company)] : []),
    {
      id: "type",
      header: "Type",
      accessorKey: "type",
      cell: ({ row }) => <span className="text-sm">{row.getValue("type")}</span>,
      size: 110,
      minSize: 90,
    },
    {
      id: "dueDate",
      header: "Due Date",
      accessorKey: "dueDate",
      cell: ({ row }) => <span className={mutedText}>{row.getValue("dueDate")}</span>,
      size: 140,
      minSize: 120,
    },
    {
      id: "truckNumber",
      header: "Truck #",
      accessorKey: "truckNumber",
      cell: ({ row }) => <span className="text-sm">{row.getValue("truckNumber")}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "trailerNumber",
      header: "Trailer #",
      accessorKey: "trailerNumber",
      cell: ({ row }) => <span className="text-sm">{row.getValue("trailerNumber")}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "name",
      header: "Name",
      accessorKey: "name",
      cell: ({ row }) => (
        <HoverPrefetchLink
          href={actions.issueHref(row.original.id)}
          className="block truncate text-left text-sm font-medium hover:underline"
        >
          {row.getValue("name")}
        </HoverPrefetchLink>
      ),
      size: 220,
      minSize: 160,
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
      size: 150,
      minSize: 130,
    },
    {
      id: "procedureName",
      header: "Procedure Name",
      accessorKey: "procedureName",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{row.getValue("procedureName")}</span>,
      size: 200,
      minSize: 160,
    },
    {
      id: "createdAt",
      header: "Date Created",
      accessorKey: "createdAt",
      cell: ({ row }) => <span className={mutedText}>{row.getValue("createdAt")}</span>,
      size: 140,
      minSize: 120,
    },
    {
      id: "assigneeName",
      header: "Assignee",
      accessorKey: "assigneeName",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{row.getValue("assigneeName")}</span>,
      size: 160,
      minSize: 130,
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const { id, isArchived, status } = row.original;
        const isResolved = status === "resolved" || status === "closed";
        return (
          <div className="flex items-center gap-0.5">
            {!isResolved ? (
              <IconAction
                label="Complete"
                onClick={() => actions.onComplete(id)}
                icon={<Check className="h-4 w-4" />}
                className="hover:text-emerald-600"
                disabled={!actions.canUpdate}
              />
            ) : null}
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
          </div>
        );
      },
      size: 90,
      minSize: 80,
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
