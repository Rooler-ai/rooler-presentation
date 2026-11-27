"use client";

import { siteAddressLine, SiteRolesChips, type SiteRead } from "@/entities/site";
import { companyColumn } from "@/shared/ui";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { IconAlertTriangle, IconDotsHorizontal, IconEdit02, IconTrash01 } from "@/shared/ui/icons";

import { NO_COORDINATES_MESSAGE } from "../model/site-form";
import { siteTimezoneLabel } from "../model/timezones";

export interface SiteColumnOptions {
  /** `company_config:update` — the row menu shows only with it. */
  canEdit: boolean;
  isMutating: boolean;
  /** Several companies selected: the Company column. */
  showCompany: boolean;
  onEdit: (site: SiteRead) => void;
  onDelete: (site: SiteRead) => void;
}

const coordinatesLine = (site: SiteRead): string | null =>
  site.latitude != null && site.longitude != null
    ? `${site.latitude.toFixed(5)}, ${site.longitude.toFixed(5)}`
    : null;

/** The Sites table: name (+ Inactive), roles, address, time zone, company under several. */
export function getSiteColumns({
  canEdit,
  isMutating,
  showCompany,
  onEdit,
  onDelete,
}: SiteColumnOptions): ColumnDef<SiteRead>[] {
  return [
    {
      id: "name",
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium text-label">{row.original.name}</span>
          {row.original.active ? null : (
            <Badge variant="outline" className="shrink-0 border-line text-label-tertiary">
              Inactive
            </Badge>
          )}
        </div>
      ),
      size: 220,
      minSize: 160,
      enableHiding: false,
    },
    {
      id: "roles",
      header: "Roles",
      cell: ({ row }) => <SiteRolesChips roles={row.original.roles} />,
      size: 280,
      minSize: 180,
      enableSorting: false,
    },
    ...(showCompany ? [companyColumn<SiteRead>((row) => row.company)] : []),
    {
      id: "address",
      header: "Address",
      cell: ({ row }) => {
        const site = row.original;
        return (
          <div className="flex min-w-0 items-center gap-1.5">
            {site.has_coordinates === false ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="inline-flex shrink-0 text-accent-orange"
                    aria-label={NO_COORDINATES_MESSAGE}
                  >
                    <IconAlertTriangle className="size-4" />
                  </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-64">{NO_COORDINATES_MESSAGE}</TooltipContent>
              </Tooltip>
            ) : null}
            <span className="line-clamp-1 text-label-secondary">
              {siteAddressLine(site) ?? coordinatesLine(site) ?? "—"}
            </span>
          </div>
        );
      },
      size: 300,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "timezone",
      accessorKey: "timezone",
      header: "Time zone",
      cell: ({ row }) => (
        <span className={row.original.timezone ? "text-label" : "text-label-tertiary"}>
          {siteTimezoneLabel(row.original.timezone)}
        </span>
      ),
      size: 220,
      minSize: 160,
    },
    {
      id: "notes",
      accessorKey: "notes",
      header: "Notes",
      cell: ({ row }) => (
        <span className="line-clamp-1 text-label-secondary">{row.original.notes || "—"}</span>
      ),
      size: 220,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) =>
        canEdit ? (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 text-label-secondary"
                  disabled={isMutating}
                  aria-label={`Actions for ${row.original.name}`}
                >
                  <IconDotsHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onSelect={() => onEdit(row.original)}>
                  <IconEdit02 className="mr-2 size-4" /> Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => onDelete(row.original)}
                >
                  <IconTrash01 className="mr-2 size-4" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : null,
      size: 56,
      minSize: 56,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}
