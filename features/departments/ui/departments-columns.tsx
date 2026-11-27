import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { StatusSelector } from "@/shared/ui/status-selector";
import { Badge } from "@/shared/ui/components/badge";
import { EntityLink, GridRowIconButton } from "@/shared/ui";
import { IconEdit02, IconTrash01 } from "@/shared/ui/icons";

import { formatDepartmentDate } from "../lib/format";
import { VISIBILITY_FIELDS } from "../model/department-form-schema";
import { VisibleFieldsCell, type VisibleFieldsExposure } from "./visible-fields-cell";
import type { DepartmentRead } from "../model/types";

export interface DepartmentColumnActions {
  isMutating: boolean;
  /** RBAC `department:update` / `department:delete` — computed by the table. */
  canUpdate: boolean;
  canDelete: boolean;
  /** Inline status change — fires an immediate PATCH of `is_active`. */
  onChangeStatus: (department: DepartmentRead, isActive: boolean) => void;
  /** Inline visibility change — fires an immediate PATCH of the `expose_*` set. */
  onChangeVisibility: (department: DepartmentRead, exposure: VisibleFieldsExposure) => void;
  /** Open the edit drawer — the row's pencil button. */
  onEdit: (department: DepartmentRead) => void;
  /** Request deletion (opens the confirmation dialog) — the row's trash button. */
  onDelete: (department: DepartmentRead) => void;
  /**
   * The department page the name links to. Only the name opens it — the row
   * does not, or a click on the inline status / visible-fields pickers would
   * leave the list.
   */
  departmentHref: (department: DepartmentRead) => string;
}

const STATUS_OPTIONS = [
  { value: "active", label: "Active", color: "#10b981" },
  { value: "inactive", label: "Inactive", color: "#6b7280" },
];

export function getDepartmentColumns(
  actions: DepartmentColumnActions,
): ColumnDef<DepartmentRead>[] {
  const { canUpdate, canDelete } = actions;
  // Figma 4286:80954 — two always-visible 30px round buttons, not an overflow menu.
  const actionsColumn: ColumnDef<DepartmentRead> = {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => (
      // The row itself opens the department; its buttons must not.
      <div className="flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
        {canUpdate ? (
          <GridRowIconButton
            label="Edit department"
            disabled={actions.isMutating}
            onClick={() => actions.onEdit(row.original)}
          >
            <IconEdit02 aria-hidden="true" />
          </GridRowIconButton>
        ) : null}
        {canDelete ? (
          <GridRowIconButton
            label="Delete department"
            destructive
            disabled={actions.isMutating}
            onClick={() => actions.onDelete(row.original)}
          >
            <IconTrash01 aria-hidden="true" />
          </GridRowIconButton>
        ) : null}
      </div>
    ),
    size: 100,
    minSize: 100,
    enableSorting: false,
    enableHiding: false,
    meta: {
      pinRight: true,
      disableColumnReorder: true,
      disableUserPinLeft: true,
    },
  };

  return [
    {
      id: "name",
      header: "Name",
      accessorKey: "name",
      enableHiding: false,
      cell: ({ row }) => (
        <EntityLink href={actions.departmentHref(row.original)} className="max-w-full">
          {row.original.name}
        </EntityLink>
      ),
      size: 200,
      minSize: 160,
    },
    {
      id: "description",
      header: "Description",
      accessorKey: "description",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="block max-w-[320px] truncate text-sm text-muted-foreground">
          {row.original.description || "—"}
        </span>
      ),
      size: 280,
      minSize: 200,
    },
    {
      id: "is_active",
      header: "Status",
      accessorKey: "is_active",
      cell: ({ row }) =>
        canUpdate ? (
          <StatusSelector
            value={row.original.is_active ? "active" : "inactive"}
            onChange={(v) => actions.onChangeStatus(row.original, v === "active")}
            options={STATUS_OPTIONS}
            disabled={actions.isMutating}
          />
        ) : (
          // Read-only: no `department:update` → plain value, no inline select.
          <Badge variant={row.original.is_active ? "outline" : "secondary"}>
            {row.original.is_active ? "Active" : "Inactive"}
          </Badge>
        ),
      size: 130,
      minSize: 110,
    },
    {
      id: "roles",
      header: "Roles",
      enableSorting: false,
      cell: ({ row }) => {
        const roles = row.original.roles ?? [];
        if (roles.length === 0) return <span className="text-sm text-muted-foreground">—</span>;
        return (
          <div className="flex flex-wrap gap-1">
            {roles.map((r) => (
              <Badge key={r.uuid} variant="secondary" className="font-normal">
                {r.name}
              </Badge>
            ))}
          </div>
        );
      },
      size: 240,
      minSize: 180,
    },
    {
      id: "visible_fields",
      header: "Visible Fields",
      enableSorting: false,
      cell: ({ row }) => {
        if (canUpdate) {
          return (
            <VisibleFieldsCell
              department={row.original}
              disabled={actions.isMutating}
              onChange={actions.onChangeVisibility}
            />
          );
        }
        // Read-only: no `department:update` → plain badges, no inline selector.
        const exposed = VISIBILITY_FIELDS.filter(({ name }) => row.original[name]);
        if (exposed.length === 0) return <span className="text-sm text-muted-foreground">—</span>;
        return (
          <div className="flex flex-wrap gap-1">
            {exposed.map(({ name, badge }) => (
              <Badge key={name} variant="secondary" className="font-normal">
                {badge}
              </Badge>
            ))}
          </div>
        );
      },
      size: 280,
      minSize: 200,
    },
    {
      id: "member_count",
      header: "Members",
      accessorKey: "member_count",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{row.original.member_count ?? 0}</span>
      ),
      size: 100,
      minSize: 90,
    },
    {
      id: "teams",
      header: "Teams",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">
          {/* The row's own tally — live teams covering a selected company. */}
          {row.original.team_count ?? 0}
        </span>
      ),
      size: 90,
      minSize: 80,
    },
    {
      id: "created_at",
      header: "Created At",
      accessorKey: "created_at",
      cell: ({ row }) => (
        <span className="text-sm">{formatDepartmentDate(row.original.created_at)}</span>
      ),
      size: 150,
      minSize: 130,
    },
    {
      id: "updated_at",
      header: "Updated At",
      accessorKey: "updated_at",
      cell: ({ row }) => (
        <span className="text-sm">{formatDepartmentDate(row.original.updated_at)}</span>
      ),
      size: 150,
      minSize: 130,
    },
    // No update/delete permission → no row-actions menu at all.
    ...(canUpdate || canDelete ? [actionsColumn] : []),
  ];
}
