import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { cn } from "@/shared/lib/cn";
import { companyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconEdit02, IconStar01, IconTrash01 } from "@/shared/ui/icons";

import type { PTITemplateListItem } from "../model/types";
import { PtiDefaultBadge } from "./pti-default-badge";

/** Figma paints every cell in the 14px medium label ink, dashes included. */
const cellClassName = "text-sm font-medium text-label";

/** 30px round action pill of the design-refresh grids (Figma 2264:186048). */
const actionPillClassName =
  "size-[30px] shrink-0 cursor-pointer rounded-full border border-line bg-surface-secondary text-label-secondary hover:bg-surface-tertiary hover:text-label";

export interface PtiTemplateColumnActions {
  /** `pti:update` / `pti:delete` — the matching action is hidden without it. */
  canUpdate: boolean;
  canDelete: boolean;
  /** Open the template's builder page. */
  onEdit: (template: PTITemplateListItem) => void;
  /** Make the template its company's default checklist (active, non-default rows only). */
  onMakeDefault: (template: PTITemplateListItem) => void;
  /** Stage the delete confirmation for a template. */
  onDelete: (template: PTITemplateListItem) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

/**
 * Fleet > PTI > Templates grid (Figma 2264:185795): row number → name → step
 * count → active pill → description, with a trailing edit/delete action rail.
 */
export function getPtiTemplatesColumns({
  canUpdate,
  canDelete,
  onEdit,
  onMakeDefault,
  onDelete,
  showCompany,
}: PtiTemplateColumnActions): ColumnDef<PTITemplateListItem>[] {
  return [
    {
      id: "no",
      header: () => <span className="block w-full text-center">No</span>,
      // Position in the list, not an id the backend knows: the endpoint returns
      // every template unpaged, so the index is stable for the rendered list.
      cell: ({ row }) => (
        <span className={cn(cellClassName, "w-full text-center tabular-nums")}>
          {row.index + 1}
        </span>
      ),
      size: 56,
      minSize: 56,
      enableSorting: false,
      enableHiding: false,
      meta: { disableColumnReorder: true },
    },
    {
      id: "name",
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn(cellClassName, "truncate")}>{row.original.name}</span>
          {row.original.is_default ? <PtiDefaultBadge /> : null}
        </span>
      ),
      size: 280,
      minSize: 180,
      enableHiding: false,
    },
    ...(showCompany ? [companyColumn<PTITemplateListItem>((row) => row.company)] : []),
    {
      id: "step_count",
      header: "Step",
      accessorKey: "step_count",
      cell: ({ row }) => {
        const steps = row.original.step_count ?? 0;
        return (
          <span className={cellClassName}>
            {steps} {steps === 1 ? "step" : "steps"}
          </span>
        );
      },
      size: 140,
      minSize: 100,
    },
    {
      id: "is_active",
      header: "Status",
      accessorKey: "is_active",
      cell: ({ row }) => (
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-[10px] border border-line bg-surface px-3 text-xs/[18px] font-medium whitespace-nowrap",
            row.original.is_active ? "text-accent-blue" : "text-label-secondary",
          )}
        >
          {row.original.is_active ? "Active" : "Inactive"}
        </span>
      ),
      size: 140,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "description",
      header: "Description",
      accessorKey: "description",
      cell: ({ row }) => (
        <span className={cn(cellClassName, "truncate")}>
          {row.original.description?.trim() ? row.original.description : "—"}
        </span>
      ),
      size: 240,
      minSize: 160,
      enableSorting: false,
      meta: { grow: true },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex w-full items-center justify-end gap-2">
          {canUpdate && row.original.is_active && !row.original.is_default ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={actionPillClassName}
              onClick={(event) => {
                event.stopPropagation();
                onMakeDefault(row.original);
              }}
              aria-label={`Make ${row.original.name} the default`}
              title="Make default"
            >
              <IconStar01 className="size-4" aria-hidden />
            </Button>
          ) : null}
          {canUpdate ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={actionPillClassName}
              onClick={(event) => {
                event.stopPropagation();
                onEdit(row.original);
              }}
              aria-label={`Edit ${row.original.name}`}
              title="Edit"
            >
              <IconEdit02 className="size-4" aria-hidden />
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={actionPillClassName}
              onClick={(event) => {
                event.stopPropagation();
                onDelete(row.original);
              }}
              aria-label={`Delete ${row.original.name}`}
              title="Delete"
            >
              <IconTrash01 className="size-4" aria-hidden />
            </Button>
          ) : null}
        </div>
      ),
      size: 140,
      minSize: 140,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}
