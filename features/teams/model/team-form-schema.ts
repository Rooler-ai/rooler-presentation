import { z } from "zod";

// The pure schema fragment, not the barrel: the barrel carries the multi-select
// (React), which the node tests of this schema must not load.
import { companyUuidsField } from "@/entities/company/model/company-uuids-schema";

import type { TeamCreate, TeamRead, TeamUpdate } from "./types";

/**
 * Create/edit form for a team (BAC-383). `department_uuid` is required on
 * create and frozen on edit — the API rejects it on PATCH (`extra="forbid"`).
 * Members are User uuids; on edit they are diffed into add/remove calls since
 * `TeamUpdate` carries scalars (and `company_uuids`) only.
 *
 * `company_uuids` — the companies the team covers. Required on create; on
 * edit the list is only the VIEWER-accessible part (`TeamRead.companies`), so
 * an empty list means "unchanged" and is omitted (triage 2026-10-13) — hence
 * the base schema has no `min(1)`; `teamCreateFormSchema` and
 * `teamEditFormSchema(true)` add the shared `companyUuidsField`.
 */
export const teamFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(255),
  department_uuid: z.string().min(1, "Select a department"),
  company_uuids: z.array(z.string()).default([]),
  description: z.string().default(""),
  is_active: z.boolean().default(true),
  user_uuids: z.array(z.string()).default([]),
  /** User uuid; `""` = no lead. The backend adds the lead to the team. */
  lead_user_uuid: z.string().default(""),
});

/** Create: the team must cover at least one company (the backend's 422 text). */
export const teamCreateFormSchema = teamFormSchema.extend({ company_uuids: companyUuidsField });

/**
 * Edit: a viewer who could see the team's companies (`hadVisibleCompanies`)
 * and removed every chip is told so instead of a silent no-op — the PATCH
 * would omit the field and "save" nothing. A viewer who saw none keeps the
 * base schema: their empty list is the "unchanged" case, never a revoke.
 */
export const teamEditFormSchema = (hadVisibleCompanies: boolean) =>
  hadVisibleCompanies
    ? teamFormSchema.extend({ company_uuids: companyUuidsField })
    : teamFormSchema;

export type TeamFormValues = z.infer<typeof teamFormSchema>;

export function teamToFormValues(team: TeamRead | null): TeamFormValues {
  return {
    name: team?.name ?? "",
    department_uuid: team?.department.uuid ?? "",
    company_uuids: (team?.companies ?? []).map((company) => company.uuid),
    description: team?.description ?? "",
    is_active: team?.is_active ?? true,
    // `members` is null on a list row — the drawer loads the detail before editing.
    user_uuids: (team?.members ?? []).map((member) => member.uuid),
    lead_user_uuid: team?.lead?.uuid ?? "",
  };
}

export function teamFormValuesToCreate(values: TeamFormValues): TeamCreate {
  return {
    name: values.name.trim(),
    department_uuid: values.department_uuid,
    company_uuids: values.company_uuids,
    description: values.description.trim() || null,
    is_active: values.is_active,
    user_uuids: values.user_uuids,
    ...(values.lead_user_uuid ? { lead_user_uuid: values.lead_user_uuid } : {}),
  };
}

/**
 * Scalars + the covered companies — the department cannot move and members go
 * through their own endpoints. `company_uuids` replaces only the accessible
 * part; an empty list is "unchanged" (omitted), never a revoke of everything.
 * The lead (vs `initial`, what the form opened with) is omitted when
 * unchanged and `null` when cleared.
 */
export function teamFormValuesToUpdate(
  values: TeamFormValues,
  initial: Pick<TeamFormValues, "lead_user_uuid">,
): TeamUpdate {
  const leadChanged = values.lead_user_uuid !== initial.lead_user_uuid;
  return {
    name: values.name.trim(),
    description: values.description.trim() || null,
    is_active: values.is_active,
    ...(values.company_uuids.length > 0 ? { company_uuids: values.company_uuids } : {}),
    ...(leadChanged ? { lead_user_uuid: values.lead_user_uuid || null } : {}),
  };
}

/**
 * A roster plus the lead. The member diff takes it on BOTH sides (the team's
 * members and the chosen ones): the PATCH puts the lead on the team, so the
 * diff must neither add them again nor take them off.
 */
export function teamRosterWithLead(values: Pick<TeamFormValues, "user_uuids" | "lead_user_uuid">) {
  const { user_uuids: members, lead_user_uuid: lead } = values;
  return lead && !members.includes(lead) ? [...members, lead] : members;
}

/** Which member uuids to add and which to remove to turn `current` into `next`. */
export function diffTeamMembers(
  current: readonly string[],
  next: readonly string[],
): { add: string[]; remove: string[] } {
  const before = new Set(current);
  const after = new Set(next);
  return {
    add: next.filter((uuid) => !before.has(uuid)),
    remove: current.filter((uuid) => !after.has(uuid)),
  };
}

/**
 * The companies a NEW team covers before the user touches the field, from the
 * URL selection: `?company=<one>` → that one; `?company=<a>,<b>` → both; no
 * `?company=` → the only company of a one-company organization, else empty so
 * the user picks. Never a scope key or a slug — ids come from the selection's
 * rows only.
 */
export function defaultTeamCompanyUuids(
  selectedCompanies: readonly { uuid: string }[],
  selectionKind: "all" | "companies",
): string[] {
  if (selectionKind === "companies") return selectedCompanies.map((company) => company.uuid);
  return selectedCompanies.length === 1 ? [selectedCompanies[0]!.uuid] : [];
}
