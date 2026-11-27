"use client";

import { useState } from "react";

import { useCompanyRolesQuery } from "@/entities/role";
import { cn } from "@/shared/lib/cn";
import { ConfirmDialog, showApiErrorToast } from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { useChangeMemberRoleMutation } from "../hooks/use-member-mutations";
import type { MemberRead } from "../model/types";

export interface RoleSelectCellProps {
  member: MemberRead;
  className?: string;
}

/**
 * Inline role picker of the members table: every organization role (system +
 * custom) from `GET /auth/rbac/roles`, written as `PATCH /core/users/{uuid}
 * { role_uuid }` — never the deprecated `role` name, never `is_active`. The
 * signed-in user's own row stays editable: the backend's bounded rule applies
 * to everyone alike ("You cannot assign a role with permissions you do not
 * hold", 403), and that sentence — like the 400 / 502 ones — is what the toast
 * shows, nothing of ours. A pick is never applied straight away: a role
 * changes what the person can do across the whole organization, so it waits
 * for a confirm naming both roles. Success is visible in the row, so no toast.
 */
export function RoleSelectCell({ member, className }: RoleSelectCellProps) {
  const roles = useCompanyRolesQuery();
  const mutation = useChangeMemberRoleMutation();

  const current = member.role?.uuid ?? "";
  const [pending, setPending] = useState<{ uuid: string; name: string } | null>(null);
  const memberName = member.full_name?.trim() || member.email;
  const currentName = member.role?.name ?? member.role_name ?? "no role";
  // The current role may be one the list has not loaded yet — keep it readable.
  const options =
    current && !roles.all.some((role) => role.uuid === current)
      ? [{ uuid: current, name: member.role?.name ?? member.role_name }, ...roles.all]
      : roles.all;

  const confirm = () => {
    if (!pending) return;
    mutation.mutate(
      { userUuid: member.uuid, roleUuid: pending.uuid },
      {
        onSuccess: () => setPending(null),
        onError: (error) => {
          setPending(null);
          showApiErrorToast(error, "The role could not be changed.");
        },
      },
    );
  };

  return (
    <>
      <Select
        // Stays on the CURRENT role while the confirm is open: the row shows
        // the new one only once the server has taken it.
        value={current || undefined}
        onValueChange={(roleUuid) => {
          if (!roleUuid || roleUuid === current) return;
          const next = options.find((role) => role.uuid === roleUuid);
          setPending({ uuid: roleUuid, name: next?.name ?? "the new role" });
        }}
        disabled={mutation.isPending || roles.isLoading}
      >
        <SelectTrigger
          aria-label={`Role of ${member.full_name?.trim() || member.email}`}
          className={cn(
            "h-7 w-fit max-w-full gap-1 rounded-lg border-line bg-surface px-2 py-0 text-sm font-medium shadow-none",
            className,
          )}
        >
          <SelectValue placeholder={member.role_name || "No role"} />
        </SelectTrigger>
        <SelectContent>
          {options.map((role) => (
            <SelectItem key={role.uuid} value={role.uuid}>
              {role.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) setPending(null);
        }}
        title={`Change ${memberName}'s role?`}
        description={
          <>
            From <span className="font-medium text-foreground">{currentName}</span> to{" "}
            <span className="font-medium text-foreground">{pending?.name}</span>. What they can see
            and do across the organization changes on their next request.
          </>
        }
        variant="default"
        confirmLabel="Change role"
        pendingLabel="Changing…"
        isPending={mutation.isPending}
        onConfirm={confirm}
      />
    </>
  );
}
