/** The part of a team row the company rule reads (`TeamRead.companies`). */
export interface TeamCompaniesSource {
  companies?: readonly { uuid: string }[] | null;
}

/**
 * Whether a team covers at least one of `companyUuids` — a driver or a load
 * assigned to a team that does not cover its company is refused (400 "Team
 * '<n>' does not cover this company"). `null` = no company rule (all
 * companies, or a caller that wants every team) → every team passes.
 * `TeamRead.companies` lists only the companies the VIEWER can access, so a
 * team covering none of them is never offered under a company rule.
 */
export const teamCoversAnyCompany = (
  team: TeamCompaniesSource,
  companyUuids: readonly string[] | null,
): boolean => {
  if (!companyUuids) return true;
  const wanted = new Set(companyUuids.map((uuid) => uuid.toLowerCase()));
  return (team.companies ?? []).some((company) => wanted.has(company.uuid.toLowerCase()));
};
