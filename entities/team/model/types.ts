/**
 * Type seam for the team entity. UI imports from here, never from
 * `generated/` directly (adapter boundary — see architecture ADRs).
 */
import type { CompanyMemberRead, TeamMemberRead, TeamRef } from "@/shared/api/generated/models";

export type { CompanyMemberRead, TeamMemberRead, TeamRef };

/**
 * The `{ uuid, name }` a driver (`managing_team`), a load (`assigned_team`) or
 * a live-board row carries for the team that manages it. Every generated
 * summary (`ManagingTeamSummary`, `AppEntitiesSchemasLoadAssignedTeamSummary`,
 * …) is assignable to this shape.
 */
export interface TeamSummary {
  uuid: string;
  name: string;
}

/** A person on a team, as the avatar group draws them. */
export interface TeamMember {
  /** User uuid */
  uuid: string;
  fullName: string;
}
