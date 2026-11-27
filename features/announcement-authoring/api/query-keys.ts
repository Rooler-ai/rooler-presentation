/**
 * Announcement authoring TanStack Query key factory (`/announcements/manage/*`,
 * `/announcements/templates`).
 *
 * Keyed by the ORGANIZATION uuid (`useOrg().uuid`), not the company scope key:
 * the backend takes the organization from the token and `X-Company-IDs`
 * filters nothing here, so a `?company=` change must neither refetch nor split
 * these entries. The prefix is listed in `ORGANIZATION_KEYED_PREFIXES`
 * (`widgets/tenant-shell/lib/selection-independent-keys.ts`, ADR 0007 §7); an
 * organization switch sweeps them like any scoped key. Deliberately NOT under
 * `["announcements"]` — that prefix is the reader's (scope-keyed) cache.
 *
 * Every member takes `orgUuid` first (the sweep test reads the parameter name).
 * Nested keys spread their parent, so `all(orgUuid)` refreshes every list,
 * detail, stats and acknowledgement read after a write.
 */
type OrgKey = string | null | undefined;

export const announcementAuthoringKeys = {
  all: (orgUuid: OrgKey) => ["announcement-authoring", orgUuid || "none"] as const,

  /** `GET /announcements/templates` — the template catalog (any member). */
  templates: (orgUuid: OrgKey) => [...announcementAuthoringKeys.all(orgUuid), "templates"] as const,
  /** `GET /announcements/manage/limits`. */
  limits: (orgUuid: OrgKey) => [...announcementAuthoringKeys.all(orgUuid), "limits"] as const,

  lists: (orgUuid: OrgKey) => [...announcementAuthoringKeys.all(orgUuid), "list"] as const,
  /** `GET /announcements/manage?status=&limit=&offset=`. */
  list: <TParams>(orgUuid: OrgKey, params: TParams) =>
    [...announcementAuthoringKeys.lists(orgUuid), params] as const,

  /** `GET /announcements/manage/{uuid}`. */
  detail: (orgUuid: OrgKey, announcementUuid: string) =>
    [...announcementAuthoringKeys.all(orgUuid), "detail", announcementUuid] as const,
  /** `GET /announcements/manage/{uuid}/stats`. */
  stats: (orgUuid: OrgKey, announcementUuid: string) =>
    [...announcementAuthoringKeys.all(orgUuid), "stats", announcementUuid] as const,
  /** `GET /announcements/manage/{uuid}/acknowledgements?status=`. */
  acknowledgements: <TParams>(orgUuid: OrgKey, announcementUuid: string, params: TParams) =>
    [
      ...announcementAuthoringKeys.all(orgUuid),
      "acknowledgements",
      announcementUuid,
      params,
    ] as const,

  /** `POST /announcements/manage/audience-size` — a read, keyed by the audience it sizes. */
  audienceSize: <TAudience>(orgUuid: OrgKey, audience: TAudience) =>
    [...announcementAuthoringKeys.all(orgUuid), "audience-size", audience] as const,
};
