import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { memberInvitationStatusPresentation } from "@/entities/member";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { StatusBadge } from "@/shared/ui";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconDotsVertical } from "@/shared/ui/icons";

import type { MemberInvitationRead } from "../model/types";

export interface InvitationColumnOptions {
  onResend: (invitation: MemberInvitationRead) => void;
  onRevoke: (invitation: MemberInvitationRead) => void;
}

/** Only a pending invitation can be resent or revoked (`invitation_not_pending` otherwise). */
export const isActionableInvitation = (invitation: MemberInvitationRead): boolean =>
  invitation.status === "pending";

const CompaniesCell = ({ invitation }: { invitation: MemberInvitationRead }) => {
  const companies = invitation.companies ?? [];
  if (companies.length === 0) {
    return <span className="text-sm text-label-tertiary">No company access</span>;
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

export function getInvitationColumns({
  onResend,
  onRevoke,
}: InvitationColumnOptions): ColumnDef<MemberInvitationRead>[] {
  return [
    {
      id: "email",
      header: "Email",
      accessorKey: "email",
      enableHiding: false,
      cell: ({ row }) => (
        <span className="truncate text-sm font-medium text-label">{row.original.email}</span>
      ),
      size: 260,
      minSize: 180,
    },
    {
      id: "role",
      header: "Role",
      accessorFn: (invitation) => invitation.role?.name,
      enableSorting: false,
      cell: ({ row }) => <span className="truncate text-sm">{row.original.role?.name ?? "—"}</span>,
      size: 160,
      minSize: 120,
    },
    {
      id: "companies",
      header: "Companies",
      enableSorting: false,
      cell: ({ row }) => <CompaniesCell invitation={row.original} />,
      size: 260,
      minSize: 180,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => {
        const { label, color } = memberInvitationStatusPresentation(row.original.status);
        return <StatusBadge label={label} color={color} />;
      },
      size: 120,
      minSize: 100,
    },
    {
      id: "invited_by",
      header: "Invited by",
      enableSorting: false,
      accessorFn: (invitation) => invitation.invited_by?.full_name ?? invitation.invited_by?.email,
      cell: ({ row }) => {
        const inviter = row.original.invited_by;
        return (
          <span className="truncate text-sm text-label-secondary">
            {inviter ? inviter.full_name?.trim() || inviter.email : "—"}
          </span>
        );
      },
      size: 180,
      minSize: 140,
    },
    {
      id: "created_at",
      header: "Sent",
      accessorKey: "created_at",
      cell: ({ row }) => (
        <span className="text-sm text-label-secondary">
          {formatDateTime(row.original.created_at)}
        </span>
      ),
      size: 170,
      minSize: 140,
    },
    {
      id: "expires_at",
      header: "Expires",
      accessorKey: "expires_at",
      cell: ({ row }) => (
        <span className="text-sm text-label-secondary">
          {row.original.expires_at ? formatDate(row.original.expires_at) : "—"}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const invitation = row.original;
        if (!isActionableInvitation(invitation)) return null;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={`Actions for the invitation to ${invitation.email}`}
              >
                <IconDotsVertical className="size-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onSelect={() => onResend(invitation)}>
                Resend invitation
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-accent-red focus:text-accent-red"
                onSelect={() => onRevoke(invitation)}
              >
                Revoke invitation
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
      size: 56,
      minSize: 56,
      meta: { pinRight: true, disableColumnReorder: true, disableUserPinLeft: true },
    },
  ];
}
