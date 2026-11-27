/**
 * Department → Teams — the teams block of a department's page, with create /
 * edit / delete (`readOnly` on General's page). Composes `features/departments`
 * (page context) and `features/teams` (list, form, mutations), which is why it
 * lives at the widgets layer; the route hands it to `DepartmentDetailPageView`
 * as `teamsSlot`.
 */
export { DepartmentTeamsSection, type DepartmentTeamsSectionProps } from "./ui";
