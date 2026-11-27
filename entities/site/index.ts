/**
 * Company sites — one list for each company's yards, home terminals, shops,
 * OSHA establishments and offices (`/settings/sites`). Read primitives shared
 * by the Sites settings screen and the site pickers on trucks, trailers, work
 * orders, the driver's home terminal and OSHA. A picker in a form is
 * `<EntitySelect entityType="site" params={{ role: "parking" }} />`
 * (`@/shared/ui/entity-select`); the CRUD screen is `features/company-sites`.
 */
export {
  SITE_ROLES,
  siteAddressLine,
  siteRoleLabel,
  type SiteRead,
  type SiteRole,
  type SiteRoleInfo,
} from "./model/site";
export { siteKeys } from "./api/query-keys";
export { useSiteQuery, useSitesQuery, type SitesQueryParams } from "./hooks/use-sites-query";
export { SiteRolesChips } from "./ui/site-roles-chips";
