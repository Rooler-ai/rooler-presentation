import type { SiteRead, SiteReadRolesItem } from "@/shared/api/generated/models";

export type { SiteRead } from "@/shared/api/generated/models";

/** One of a site's jobs (`SiteRole` on the backend). A site has at least one. */
export type SiteRole = SiteReadRolesItem;

export interface SiteRoleInfo {
  value: SiteRole;
  label: string;
  /** One short line: what the role is used for. */
  description: string;
}

/** Every role, in the order forms and filters list them. */
export const SITE_ROLES: readonly SiteRoleInfo[] = [
  {
    value: "parking",
    label: "Parking",
    description: "Trucks and trailers park here (their home yard).",
  },
  {
    value: "home_terminal",
    label: "Home terminal",
    description: "Drivers report to it. Sets the time zone of their license-action notice.",
  },
  {
    value: "shop",
    label: "Shop",
    description: "Repairs and maintenance happen here (work orders).",
  },
  {
    value: "osha_establishment",
    label: "OSHA establishment",
    description: "Keeps its own OSHA injury log and yearly summary.",
  },
  {
    value: "office",
    label: "Office",
    description: "An office of the company.",
  },
];

/** "Home terminal" for `home_terminal`; an unknown role reads as itself. */
export const siteRoleLabel = (role: string): string =>
  SITE_ROLES.find((info) => info.value === role)?.label ?? role;

/** "1 Main St, Dallas, TX 75201" — the parts that are set, `null` when none. */
export const siteAddressLine = (
  site: Pick<SiteRead, "street" | "city" | "state" | "zip_code">,
): string | null => {
  const stateZip = [site.state, site.zip_code].filter(Boolean).join(" ");
  const parts = [site.street, site.city, stateZip].filter((part): part is string =>
    Boolean(part && part.trim()),
  );
  return parts.length > 0 ? parts.join(", ") : null;
};
