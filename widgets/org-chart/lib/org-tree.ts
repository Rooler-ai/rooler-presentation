/**
 * Company org structure → a tree, from the three list reads that describe it.
 *
 * The shape is exactly three levels — Department → Team → Member. Departments
 * do NOT nest (the API carries no parent/child field on `DepartmentRead`), and
 * teams are flat inside exactly one department by design (BAC-383): "D1" and
 * "D1 updates" are siblings whose relation lives in the name, not the schema.
 * Nothing here parses names to invent a deeper hierarchy.
 *
 * Membership is read off the member directory rather than each team's own
 * `members` list: a team LIST row leaves `members` null, so filling it in would
 * cost one detail request per team, while `CompanyMemberRead` already carries
 * both `departments` and `teams` for every person in one drained read.
 */
import type { CompanyMemberRead, DepartmentRead } from "@/features/departments";
import type { TeamRead } from "@/features/teams";

export type OrgNodeKind = "company" | "department" | "team" | "bucket" | "member";

export interface OrgTreeNode {
  id: string;
  kind: OrgNodeKind;
  label: string;
  /** Secondary line — a role for a person, a tally for a group. */
  caption?: string;
  /** Uuid of the record behind the node; absent on synthetic buckets. */
  entityUuid?: string;
  isOnline?: boolean;
  children: OrgTreeNode[];
}

export interface BuildOrgTreeInput {
  companyName: string;
  departments: readonly DepartmentRead[];
  teams: readonly TeamRead[];
  members: readonly CompanyMemberRead[];
}

/** A person with no name on their record still needs a stable, readable node. */
const memberLabel = (member: CompanyMemberRead) => member.full_name?.trim() || "Unnamed user";

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

const memberNode = (member: CompanyMemberRead, parentId: string): OrgTreeNode => ({
  // A person sitting in several teams appears under each of them, so the node
  // id has to be scoped by parent — `member.uuid` alone would collide and
  // React Flow would drop every duplicate but the first.
  id: `${parentId}::member:${member.uuid}`,
  kind: "member",
  label: memberLabel(member),
  caption: member.role?.name,
  entityUuid: member.uuid,
  isOnline: member.is_online ?? false,
  children: [],
});

const byLabel = (a: OrgTreeNode, b: OrgTreeNode) => a.label.localeCompare(b.label);

/**
 * Builds the tree rendered by the org chart.
 *
 * Only active departments and teams are placed — the chart describes the org as
 * it stands, and a soft-deleted team is not part of it. Two synthetic buckets
 * keep the picture honest rather than silently dropping people: members in a
 * department but in none of its teams hang under a "No team" bucket, and
 * members in no department at all under a "No department" bucket off the root.
 */
export function buildOrgTree({
  companyName,
  departments,
  teams,
  members,
}: BuildOrgTreeInput): OrgTreeNode {
  const activeDepartments = departments.filter((department) => department.is_active);
  const departmentIds = new Set(activeDepartments.map((department) => department.uuid));

  // Teams grouped under the department they belong to. A team pointing at a
  // department that is not rendered has nowhere to hang, so it is skipped —
  // its members still surface through their other departments or the
  // "No department" bucket.
  const teamsByDepartment = new Map<string, TeamRead[]>();
  const renderedTeamIds = new Set<string>();
  for (const team of teams) {
    if (!team.is_active) continue;
    if (!departmentIds.has(team.department.uuid)) continue;
    renderedTeamIds.add(team.uuid);
    const bucket = teamsByDepartment.get(team.department.uuid);
    if (bucket) bucket.push(team);
    else teamsByDepartment.set(team.department.uuid, [team]);
  }

  // One pass over the directory fills every seat: a member lands under each of
  // their rendered teams, and under a department's "No team" bucket only when
  // they hold no rendered team inside that department.
  const membersByTeam = new Map<string, CompanyMemberRead[]>();
  const teamlessByDepartment = new Map<string, CompanyMemberRead[]>();
  const unplaced: CompanyMemberRead[] = [];

  const push = (map: Map<string, CompanyMemberRead[]>, key: string, member: CompanyMemberRead) => {
    const bucket = map.get(key);
    if (bucket) bucket.push(member);
    else map.set(key, [member]);
  };

  const departmentOfTeam = new Map(teams.map((team) => [team.uuid, team.department.uuid]));

  for (const member of members) {
    const memberTeamIds = (member.teams ?? [])
      .map((team) => team.uuid)
      .filter((uuid) => renderedTeamIds.has(uuid));

    for (const teamUuid of memberTeamIds) push(membersByTeam, teamUuid, member);

    const coveredDepartments = new Set(
      memberTeamIds.map((teamUuid) => departmentOfTeam.get(teamUuid)).filter(Boolean) as string[],
    );

    const memberDepartmentIds = (member.departments ?? [])
      .map((department) => department.uuid)
      .filter((uuid) => departmentIds.has(uuid));

    for (const departmentUuid of memberDepartmentIds) {
      if (!coveredDepartments.has(departmentUuid)) {
        push(teamlessByDepartment, departmentUuid, member);
      }
    }

    if (memberDepartmentIds.length === 0 && memberTeamIds.length === 0) unplaced.push(member);
  }

  const departmentNodes = [...activeDepartments].sort((a, b) => a.name.localeCompare(b.name));

  const children: OrgTreeNode[] = departmentNodes.map((department) => {
    const departmentId = `department:${department.uuid}`;

    const teamChildren = (teamsByDepartment.get(department.uuid) ?? [])
      .sort((a, b) => a.name.localeCompare(b.name))
      .map<OrgTreeNode>((team) => {
        const teamId = `team:${team.uuid}`;
        const roster = membersByTeam.get(team.uuid) ?? [];
        return {
          id: teamId,
          kind: "team",
          label: team.name,
          // `members_count` is the backend's own tally; the roster below is
          // what the directory could resolve. They differ when a member row is
          // filtered out of the directory, so show the authoritative number.
          caption: plural(team.members_count ?? roster.length, "member"),
          entityUuid: team.uuid,
          children: roster.map((member) => memberNode(member, teamId)).sort(byLabel),
        };
      });

    const teamless = teamlessByDepartment.get(department.uuid) ?? [];
    if (teamless.length > 0) {
      const bucketId = `${departmentId}::no-team`;
      teamChildren.push({
        id: bucketId,
        kind: "bucket",
        label: "No team",
        caption: plural(teamless.length, "member"),
        children: teamless.map((member) => memberNode(member, bucketId)).sort(byLabel),
      });
    }

    return {
      id: departmentId,
      kind: "department",
      label: department.name,
      caption: plural(department.member_count ?? 0, "member"),
      entityUuid: department.uuid,
      children: teamChildren,
    };
  });

  if (unplaced.length > 0) {
    const bucketId = "root::no-department";
    children.push({
      id: bucketId,
      kind: "bucket",
      label: "No department",
      caption: plural(unplaced.length, "member"),
      children: unplaced.map((member) => memberNode(member, bucketId)).sort(byLabel),
    });
  }

  return {
    id: "company",
    kind: "company",
    label: companyName,
    caption: plural(members.length, "member"),
    children,
  };
}

/** Ids of every node that has children — the set the chart can collapse. */
export function collapsibleIds(root: OrgTreeNode): string[] {
  const ids: string[] = [];
  const walk = (node: OrgTreeNode) => {
    if (node.children.length === 0) return;
    ids.push(node.id);
    node.children.forEach(walk);
  };
  walk(root);
  return ids;
}
