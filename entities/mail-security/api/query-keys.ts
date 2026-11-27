/**
 * Mail security TanStack Query key factory — public contract of the slice.
 *
 * Keyed by the ORGANIZATION uuid (`useOrg().uuid`), not the company scope key:
 * mail security is organization-level (the backend ignores `X-Company-IDs`
 * here; a mailbox follows its user, the policy / lists / verdict log are the
 * organization's), so a `?company=` change must neither refetch nor split
 * these entries. Listed in `ORGANIZATION_KEYED_PREFIXES`
 * (`widgets/tenant-shell/lib/selection-independent-keys.ts`, ADR 0007 §7); an
 * organization switch sweeps them like any scoped key.
 *
 * Every member takes `orgUuid` first (the sweep test reads the parameter name).
 * Nested keys spread their parent, so `verdicts(orgUuid)` invalidates every
 * verdict list and detail, `mailboxes(orgUuid)` every mailbox's policy and lists.
 */
type OrgKey = string | null | undefined;

export const mailSecurityKeys = {
  all: (orgUuid: OrgKey) => ["mail-security", orgUuid || "none"] as const,

  /** Every mailbox's policy + lists (an org policy change moves their defaults). */
  mailboxes: (orgUuid: OrgKey) => [...mailSecurityKeys.all(orgUuid), "mailbox"] as const,
  mailbox: (orgUuid: OrgKey, connectionUuid: string) =>
    [...mailSecurityKeys.mailboxes(orgUuid), connectionUuid] as const,
  /** `GET /mail-security/mailboxes/{connection_uuid}/policy`. */
  mailboxPolicy: (orgUuid: OrgKey, connectionUuid: string) =>
    [...mailSecurityKeys.mailbox(orgUuid, connectionUuid), "policy"] as const,
  mailboxLists: (orgUuid: OrgKey, connectionUuid: string) =>
    [...mailSecurityKeys.mailbox(orgUuid, connectionUuid), "lists"] as const,
  /** `GET /mail-security/mailboxes/{connection_uuid}/lists` (querykit params). */
  mailboxList: <TParams>(orgUuid: OrgKey, connectionUuid: string, params: TParams) =>
    [...mailSecurityKeys.mailboxLists(orgUuid, connectionUuid), params] as const,

  /** `GET /mail-security/policy`. */
  orgPolicy: (orgUuid: OrgKey) => [...mailSecurityKeys.all(orgUuid), "policy"] as const,
  orgLists: (orgUuid: OrgKey) => [...mailSecurityKeys.all(orgUuid), "lists"] as const,
  /** `GET /mail-security/lists` (querykit params). */
  orgList: <TParams>(orgUuid: OrgKey, params: TParams) =>
    [...mailSecurityKeys.orgLists(orgUuid), params] as const,

  verdicts: (orgUuid: OrgKey) => [...mailSecurityKeys.all(orgUuid), "verdicts"] as const,
  /** `GET /mail-security/verdicts` (querykit params + `connection_uuid` / `include_clean` / `category`). */
  verdictList: <TParams>(orgUuid: OrgKey, params: TParams) =>
    [...mailSecurityKeys.verdicts(orgUuid), "list", params] as const,
  /** `GET /mail-security/verdicts/{verdict_uuid}`. */
  verdictDetail: (orgUuid: OrgKey, verdictUuid: string) =>
    [...mailSecurityKeys.verdicts(orgUuid), "detail", verdictUuid] as const,

  /** Stats + the digest (both move when a verdict is released / reported). */
  stats: (orgUuid: OrgKey) => [...mailSecurityKeys.all(orgUuid), "stats"] as const,
  /** `GET /mail-security/stats`. */
  statsSeries: <TParams>(orgUuid: OrgKey, params: TParams) =>
    [...mailSecurityKeys.stats(orgUuid), "series", params] as const,
  /** `GET /mail-security/stats/current-week`. */
  statsCurrentWeek: (orgUuid: OrgKey, scope: string) =>
    [...mailSecurityKeys.stats(orgUuid), "current-week", scope] as const,
  /** `GET /mail-security/digests/latest`. */
  digestLatest: (orgUuid: OrgKey) =>
    [...mailSecurityKeys.stats(orgUuid), "digest", "latest"] as const,

  advisories: (orgUuid: OrgKey) => [...mailSecurityKeys.all(orgUuid), "advisories"] as const,
  /** `GET /mail-security/advisories` (published). */
  advisoryList: <TParams>(orgUuid: OrgKey, params: TParams) =>
    [...mailSecurityKeys.advisories(orgUuid), "list", params] as const,
  /** `GET /mail-security/advisories/{slug}`. */
  advisoryBySlug: (orgUuid: OrgKey, slug: string) =>
    [...mailSecurityKeys.advisories(orgUuid), "slug", slug] as const,
  manageAdvisories: (orgUuid: OrgKey) =>
    [...mailSecurityKeys.advisories(orgUuid), "manage"] as const,
  /** `GET /mail-security/advisories/manage`. */
  manageAdvisoryList: <TParams>(orgUuid: OrgKey, params: TParams) =>
    [...mailSecurityKeys.manageAdvisories(orgUuid), "list", params] as const,
  /** `GET /mail-security/advisories/manage/{uuid}`. */
  manageAdvisoryDetail: (orgUuid: OrgKey, advisoryUuid: string) =>
    [...mailSecurityKeys.manageAdvisories(orgUuid), "detail", advisoryUuid] as const,
};

/**
 * `useQueryConfig(entity, …)` entity names (key `["query-config", entity]`,
 * allow-listed): the config is static per endpoint, so the mailbox one is not
 * per connection.
 */
export const MAIL_SECURITY_QUERY_CONFIG_ENTITIES = {
  verdicts: "mail-security-verdicts",
  orgLists: "mail-security-org-lists",
  mailboxLists: "mail-security-mailbox-lists",
  advisories: "mail-security-advisories",
  manageAdvisories: "mail-security-manage-advisories",
} as const;
