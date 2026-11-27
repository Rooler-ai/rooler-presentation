import type {
  AnnouncementAudienceCompanies,
  AnnouncementAudienceDepartments,
  AnnouncementAudienceOrganization,
  AnnouncementAudienceRoles,
  AnnouncementAudienceUsers,
  OrganizationAnnouncementRead,
} from "@/shared/api/generated/models";

/**
 * Audiences of an organization's WEB announcement (guide §5). The driver-app
 * kinds (`drivers_all` / `drivers`) are only summarised here — this page does
 * not author them yet. Pure — tested by path.
 */

export const WEB_AUDIENCE_KINDS = [
  "organization",
  "companies",
  "departments",
  "roles",
  "users",
] as const;
export type WebAudienceKind = (typeof WEB_AUDIENCE_KINDS)[number];

/** A kind that names its members (`uuids`, 1–500). */
export type ListAudienceKind = Exclude<WebAudienceKind, "organization">;
export const AUDIENCE_UUIDS_MAX = 500;

export const AUDIENCE_KIND_LABELS: Record<WebAudienceKind, string> = {
  organization: "Everyone",
  companies: "Companies",
  departments: "Departments",
  roles: "Roles",
  users: "People",
};

export const isWebAudienceKind = (value: unknown): value is WebAudienceKind =>
  typeof value === "string" && (WEB_AUDIENCE_KINDS as readonly string[]).includes(value);

export type AnnouncementAudience = OrganizationAnnouncementRead["audience"];
/** The five web kinds' body (`surface: "web"`). */
export type WebAudience =
  | AnnouncementAudienceOrganization
  | AnnouncementAudienceCompanies
  | AnnouncementAudienceDepartments
  | AnnouncementAudienceRoles
  | AnnouncementAudienceUsers;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** One line naming who an announcement is for ("Everyone", "3 departments", "All drivers"). */
export function audienceSummary(audience: AnnouncementAudience | null | undefined): string {
  if (!audience) return "—";
  switch (audience.kind) {
    case "organization":
      return "Everyone";
    case "companies":
      return count(audience.uuids.length, "company", "companies");
    case "departments":
      return count(audience.uuids.length, "department", "departments");
    case "roles":
      return count(audience.uuids.length, "role", "roles");
    case "users":
      return count(audience.uuids.length, "person", "people");
    case "drivers_all": {
      const companies = audience.company_uuids?.length ?? 0;
      return companies > 0
        ? `Drivers of ${count(companies, "company", "companies")}`
        : "All drivers";
    }
    case "drivers":
      return count(audience.uuids.length, "driver", "drivers");
    default:
      return "—";
  }
}

/** The audience the form holds, as the write body's `audience` — `null` while a list kind is empty. */
export function audienceFromForm(
  kind: WebAudienceKind,
  uuids: readonly string[],
): WebAudience | null {
  if (kind === "organization") return { kind: "organization" } as const;
  const unique = Array.from(new Set(uuids.filter(Boolean)));
  if (unique.length === 0) return null;
  return { kind, uuids: unique } as WebAudience;
}
