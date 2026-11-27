import type { MemberRead } from "@/entities/member";

/**
 * The members who reach at least one of `companyUuids` — the "In selected
 * companies" chip. Client-side on purpose: `GET /core/users` lists the whole
 * organization and has no `companies.*` filter (triage M6), and the list is
 * small enough to narrow in memory. Case-insensitive: a row's uuid is
 * verbatim, a selection's is lower-cased.
 */
export const membersInCompanies = <T extends Pick<MemberRead, "companies">>(
  members: readonly T[],
  companyUuids: readonly string[],
): T[] => {
  const wanted = new Set(companyUuids.map((uuid) => uuid.toLowerCase()));
  if (wanted.size === 0) return [...members];
  return members.filter((member) =>
    (member.companies ?? []).some((company) => wanted.has(company.uuid.toLowerCase())),
  );
};
