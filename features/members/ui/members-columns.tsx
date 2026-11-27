import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { memberStatusPresentation } from "@/entities/member";
import { formatDate, formatDateTime, getInitials } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";
import { StatusBadge } from "@/shared/ui";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconAlertTriangle, IconDotsVertical } from "@/shared/ui/icons";

import type { MemberRead } from "../model/types";
import { RoleSelectCell } from "./role-select-cell";

export interface MemberColumnOptions {
  /** `member:update` + `role:read` — the inline role picker; otherwise the role is text. */
  canChangeRole: boolean;
  /** The signed-in user — their own company access is never revoked from here (403 server-side). */
  meUuid: string | null;
  /**
   * The ONE selected company (`?company=<one>`), when the viewer holds
   * `company_access:update`: a row that can reach it gets "Revoke access to
   * <name>". Under several / all companies the editor is the only way to
   * revoke, so no action is offered (`null`).
   */
  revokeCompany: { uuid: string; name: string } | null;
  onRevoke: (member: MemberRead, company: { uuid: string; name: string }) => void;
  /**
   * `company_access:update` — the row menu's "Company access…" editor (any
   * selection). Never on the viewer's own row: the server refuses that (403).
   */
  canEditAccess: boolean;
  onEditAccess: (member: MemberRead) => void;
}

const NameCell = ({ member }: { member: MemberRead }) => {
  const name = member.full_name?.trim() || member.email;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="relative shrink-0">
        <Avatar className="size-7">
          {member.avatar_url ? (
            <AvatarImage src={member.avatar_url} alt="" className="object-cover" />
          ) : null}
          <AvatarFallback className="bg-surface-secondary text-[10px] font-semibold text-label-secondary">
            {getInitials(name)}
          </AvatarFallback>
        </Avatar>
        {/* Presence dot — the same signal the member pickers draw. */}
        <span
          aria-hidden
          className={cn(
            "absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-surface",
            member.is_online ? "bg-accent-green" : "bg-label-tertiary/40",
          )}
        />
      </span>
      <span className="truncate text-sm font-medium text-label">{name}</span>
      {member.is_online ? <span className="sr-only">(online)</span> : null}
    </span>
  );
};

const CompaniesCell = ({ member }: { member: MemberRead }) => {
  const companies = member.companies ?? [];
  if (companies.length === 0) {
    // Freshly invited (JIT) members land here: in the organization, in no
    // company yet — they never appear in a company-scoped picker until an
    // admin grants access, so say it loudly.
    return (
      <Badge
        variant="outline"
        className="gap-1 border-accent-orange/40 font-normal text-accent-orange"
      >
        <IconAlertTriangle className="size-3" aria-hidden />
        No company access
      </Badge>
    );
  }
  return (
    <span className="flex flex-wrap gap-1">
      {companies.map((company) => (
        <Badge key={company.uuid} variant="secondary" className="font-normal">
          {company.name}
        </Badge>
      ))}
    </span>
  );
};

export function getMemberColumns(options: MemberColumnOptions): ColumnDef<MemberRead>[] {
  const { canChangeRole, meUuid, revokeCompany, onRevoke, canEditAccess, onEditAccess } = options;

  const columns: ColumnDef<MemberRead>[] = [
    {
      id: "full_name",
      header: "Name",
      accessorKey: "full_name",
      enableHiding: false,
      cell: ({ row }) => <NameCell member={row.original} />,
      size: 240,
      minSize: 180,
    },
    {
      id: "email",
      header: "Email",
      accessorKey: "email",
      cell: ({ row }) => (
        <span className="truncate text-sm text-label-secondary">{row.original.email}</span>
      ),
      size: 240,
      minSize: 180,
    },
    {
      id: "role",
      header: "Role",
      accessorFn: (member) => member.role?.name ?? member.role_name,
      enableSorting: false,
      cell: ({ row }) =>
        canChangeRole ? (
          <RoleSelectCell member={row.original} />
        ) : (
          <span className="truncate text-sm">
            {row.original.role?.name ?? row.original.role_name ?? "—"}
          </span>
        ),
      size: 180,
      minSize: 140,
    },
    {
      id: "companies",
      header: "Companies",
      enableSorting: false,
      cell: ({ row }) => <CompaniesCell member={row.original} />,
      size: 260,
      minSize: 180,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => {
        // Read-only: `is_active` / `status` are WorkOS-owned, there is no toggle.
        const { label, color } = memberStatusPresentation(row.original.status);
        return <StatusBadge label={label} color={color} />;
      },
      size: 120,
      minSize: 100,
    },
    {
      id: "last_login",
      header: "Last login",
      accessorKey: "last_login",
      cell: ({ row }) => (
        <span className="text-sm text-label-secondary">
          {row.original.last_login ? formatDateTime(row.original.last_login) : "—"}
        </span>
      ),
      size: 170,
      minSize: 140,
    },
    {
      id: "created_at",
      header: "Created",
      accessorKey: "created_at",
      cell: ({ row }) => <span className="text-sm">{formatDate(row.original.created_at)}</span>,
      size: 130,
      minSize: 110,
    },
  ];

  if (revokeCompany || canEditAccess) {
    columns.push({
      id: "actions",
      header: "",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const member = row.original;
        // Your own access is not yours to change (403 server-side) — no menu at all.
        if (meUuid && member.uuid.toLowerCase() === meUuid.toLowerCase()) return null;
        const canRevoke =
          revokeCompany !== null &&
          (member.companies ?? []).some(
            (company) => company.uuid.toLowerCase() === revokeCompany.uuid.toLowerCase(),
          );
        if (!canRevoke && !canEditAccess) return null;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={`Actions for ${member.full_name?.trim() || member.email}`}
              >
                <IconDotsVertical className="size-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {canEditAccess ? (
                <DropdownMenuItem onSelect={() => onEditAccess(member)}>
                  Company access…
                </DropdownMenuItem>
              ) : null}
              {canRevoke && revokeCompany ? (
                <DropdownMenuItem
                  className="text-accent-red focus:text-accent-red"
                  onSelect={() => onRevoke(member, revokeCompany)}
                >
                  Revoke access to {revokeCompany.name}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
      size: 56,
      minSize: 56,
      meta: { pinRight: true, disableColumnReorder: true, disableUserPinLeft: true },
    });
  }

  return columns;
}
