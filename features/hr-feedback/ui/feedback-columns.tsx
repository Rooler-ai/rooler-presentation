import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Check } from "lucide-react";

import { CellActions, companyColumn, RatingStars } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";

import { formatFeedbackDate } from "../lib/format";
import type { FeedbackRead } from "../model/types";
import { FeedbackTypeBadge } from "./feedback-type-badge";

export interface FeedbackColumnActions {
  onOpen: (feedback: FeedbackRead) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

export function getFeedbackColumns(actions: FeedbackColumnActions): ColumnDef<FeedbackRead>[] {
  return [
    {
      id: "feedback_type",
      header: "Type",
      accessorKey: "feedback_type",
      enableHiding: false,
      cell: ({ row }) => (
        <div className="group/cell relative flex w-full min-w-0 items-center pr-2">
          <FeedbackTypeBadge type={row.original.feedback_type} />
          <CellActions onOpen={() => actions.onOpen(row.original)} openAriaLabel="Open feedback" />
        </div>
      ),
      size: 130,
      minSize: 110,
    },
    ...(actions.showCompany ? [companyColumn<FeedbackRead>((row) => row.company)] : []),
    {
      id: "rating",
      header: "Rating",
      accessorKey: "rating",
      cell: ({ row }) => <RatingStars rating={row.original.rating} />,
      size: 120,
      minSize: 110,
    },
    {
      id: "subject_user",
      header: "About",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm">{row.original.subject_user?.full_name?.trim() || "—"}</span>
      ),
      size: 180,
      minSize: 150,
    },
    {
      id: "department",
      header: "Department",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm">{row.original.department?.name?.trim() || "—"}</span>
      ),
      size: 160,
      minSize: 140,
    },
    {
      id: "submitted_by",
      header: "From",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm">
          {row.original.submitted_by?.full_name?.trim() || (
            <span className="text-muted-foreground italic">Anonymous</span>
          )}
        </span>
      ),
      size: 180,
      minSize: 150,
    },
    {
      id: "comment",
      header: "Comment",
      accessorKey: "comment",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="block max-w-[360px] truncate text-sm text-muted-foreground">
          {row.original.comment?.trim() || "—"}
        </span>
      ),
      size: 320,
      minSize: 200,
    },
    {
      id: "acknowledged",
      header: "Ack",
      accessorKey: "acknowledged",
      cell: ({ row }) => {
        const ack = Boolean(row.original.acknowledged);
        return (
          <span
            className={cn(
              "inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium",
              ack
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
            )}
          >
            {ack ? (
              <>
                <Check className="h-3 w-3" /> Yes
              </>
            ) : (
              "Pending"
            )}
          </span>
        );
      },
      size: 110,
      minSize: 100,
    },
    {
      id: "created_at",
      header: "Received",
      accessorKey: "created_at",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatFeedbackDate(row.original.created_at)}</span>
      ),
      size: 170,
      minSize: 140,
    },
  ];
}
