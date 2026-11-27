"use client";

import { cn } from "@/shared/lib/cn";

import { useDepartmentMembersQuery } from "../../hooks/use-department-members-query";
import { VISIBILITY_FIELDS } from "../../model/department-form-schema";
import { formatDepartmentDate } from "../../lib/format";
import type { DepartmentDetailRead, DepartmentMemberRef } from "../../model/types";

/** One `label : value` line of the rail — 148px label column, as in Figma 4309:82523. */
function RailRow({
  label,
  value,
  title,
  note,
}: {
  label: string;
  value: string;
  title?: string;
  /** A muted second line under the value. */
  note?: string;
}) {
  return (
    <div className="flex items-start gap-4" title={title}>
      <dt className="w-[148px] shrink-0 text-label-secondary">{label} :</dt>
      <dd className="flex min-w-0 flex-col text-label [overflow-wrap:anywhere]">
        <span>{value}</span>
        {note ? <span className="text-xs/4 text-label-secondary">{note}</span> : null}
      </dd>
    </div>
  );
}

/** A role changed in WorkOS can take a manager out of the department without an edit (handoff 19). */
const NOT_A_MEMBER_NOTE = "Not in this department any more";

export interface DepartmentDetailsRailProps {
  department: DepartmentDetailRead;
  /** Teams of this department covering a selected company (`teams` / `team_count`). */
  teamsCount: number | undefined;
}

/**
 * The department's read-only facts (Figma 4309:82520): name + status pill, then
 * what the department IS — its roles, which member fields it exposes, its size
 * and dates — and the description in a framed box. Editing happens in the
 * drawer the page header opens; nothing here is a control.
 */
export function DepartmentDetailsRail({ department, teamsCount }: DepartmentDetailsRailProps) {
  const roles = (department.roles ?? []).map((role) => role.name).filter(Boolean);
  // The Members card reads the same list — one request. Until it lands nobody
  // is flagged, so a loading page never says a manager has left.
  const { data: membersData } = useDepartmentMembersQuery(department.uuid);
  const members = department.members ?? membersData;
  const memberUuids = members ? new Set(members.map((member) => member.uuid)) : null;
  const postNote = (person: DepartmentMemberRef | null | undefined) =>
    person && memberUuids && !memberUuids.has(person.uuid) ? NOT_A_MEMBER_NOTE : undefined;
  const personName = (person: DepartmentMemberRef | null | undefined) =>
    person ? person.full_name?.trim() || person.uuid : "—";

  return (
    <aside className="flex w-full shrink-0 flex-col gap-3 bg-surface px-4 pt-3 pb-4 xl:w-[412px]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-lg/6 font-semibold text-label">{department.name}</h2>
        <span
          className={cn(
            "inline-flex h-6 shrink-0 items-center rounded-[14px] px-3 text-xs/[18px] font-medium",
            department.is_active
              ? "bg-accent-green/10 text-accent-green"
              : "bg-surface-secondary text-label-secondary",
          )}
        >
          {department.is_active ? "Active" : "Inactive"}
        </span>
      </div>

      <span className="h-px w-full bg-line" aria-hidden="true" />

      <dl className="flex flex-col gap-2 text-sm/5 font-medium">
        <RailRow label="Roles" value={roles.length > 0 ? roles.join(", ") : "—"} />
        <RailRow
          label="Manager"
          value={personName(department.manager)}
          note={postNote(department.manager)}
        />
        <RailRow
          label="Delegate"
          value={personName(department.delegate)}
          note={postNote(department.delegate)}
        />
        <RailRow
          label="Assign tasks automatically"
          value={department.auto_assign === false ? "Off" : "On"}
        />
        {VISIBILITY_FIELDS.map(({ name, label }) => (
          <RailRow
            key={name}
            label={label}
            value={department[name] === false ? "Hidden" : "Visible"}
          />
        ))}
        <RailRow label="Member count" value={String(department.member_count ?? 0)} />
        <RailRow
          label="Teams count"
          value={teamsCount === undefined ? "—" : String(teamsCount)}
          // Follows the company selection, so it can differ from a one-company view.
          title="Teams covering the selected companies"
        />
        <RailRow label="Created At" value={formatDepartmentDate(department.created_at)} />
        <RailRow label="Updated At" value={formatDepartmentDate(department.updated_at)} />
      </dl>

      <div className="flex flex-col gap-0.5 rounded-xl border border-line p-3 text-sm/5 font-medium">
        <span className="text-label-secondary">Description</span>
        <p className="whitespace-pre-wrap text-label [overflow-wrap:anywhere]">
          {department.description?.trim() || "—"}
        </p>
      </div>
    </aside>
  );
}
