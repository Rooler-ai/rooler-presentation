import type { MeOrganizationItem } from "@/shared/api/generated/models";
import { COMPANY_PARAM } from "@/shared/tenancy/company-selection";
import { parseOrgSegment, segmentNamesOrganization } from "@/shared/tenancy/org-segment";
import { scopedHref } from "@/shared/tenancy/scoped-href";

/**
 * The Route Handler that switches the WorkOS session to another organization
 * of the user and comes back to the deep link. A Server Component cannot write
 * the session cookie, so the org layout only redirects here — and the in-app
 * switcher navigates the document here too: the switch rotates the session
 * cookie, and only a fresh document drops the old organization's access
 * token, caches and realtime socket at once.
 */
export const ORG_SWITCH_ROUTE = "/api/auth/switch-org";

/** `/api/auth/switch-org?org=…&returnTo=…` for a segment that names another organization of the user. */
export const orgSwitchHref = (segment: string, returnTo: string): string =>
  `${ORG_SWITCH_ROUTE}?org=${encodeURIComponent(segment)}&returnTo=${encodeURIComponent(returnTo)}`;

/**
 * The switcher's target: the handler, returning to the organization's root
 * (`/{slug}` — the layout then lands on the first readable section; no
 * `?company=` means every company of the new organization).
 */
export const orgSwitchRootHref = (target: Pick<MeOrganizationItem, "slug">): string =>
  orgSwitchHref(target.slug, scopedHref(target.slug, "/"));

type OrgIdentity = Pick<MeOrganizationItem, "uuid" | "slug">;

/**
 * The organization a raw segment names in the user's list — by slug or by
 * uuid, either in any case. A reserved word or junk names none, so a crafted
 * `?org=` can never resolve to anything the list does not hold.
 */
export const resolveOrgSwitchTarget = <T extends OrgIdentity>(
  organizations: readonly T[],
  raw: string | null | undefined,
): T | undefined => {
  const segment = parseOrgSegment(raw);
  if (!segment) return undefined;
  return organizations.find((organization) => segmentNamesOrganization(segment, organization));
};

/**
 * Loop guard: the WorkOS session is already on the target. Switching again
 * would change nothing, and when the backend still disagrees with WorkOS the
 * layout would send the request straight back here — a request switches at
 * most once.
 */
export const isOrgSwitchLoop = (
  sessionOrganizationId: string | null | undefined,
  target: Pick<MeOrganizationItem, "workos_org_id">,
): boolean => Boolean(sessionOrganizationId) && sessionOrganizationId === target.workos_org_id;

// Same-origin path only: one leading slash, not `//host` and not `/\host`
// (browsers read a backslash as a slash), never a scheme.
const SAME_ORIGIN_PATH_RE = /^\/(?![/\\])/;
const RESOLVE_BASE = "http://return-to.invalid";

const queryParamName = (pair: string): string => {
  const eq = pair.indexOf("=");
  const key = eq === -1 ? pair : pair.slice(0, eq);
  try {
    return decodeURIComponent(key.replace(/\+/g, " "));
  } catch {
    return key;
  }
};

/**
 * Where the switch lands. The raw `returnTo` is trusted only as a same-origin
 * path whose first segment names the target organization (its slug or uuid,
 * any case — rewritten to the canonical slug, or the layout would see a
 * mismatch again); anything else is the target's root. `?company=` is
 * dropped: the ids of the old link belong to the other organization, and the
 * selection memory is per organization anyway. Other params stay verbatim.
 */
export const safeReturnTo = (raw: string | null | undefined, target: OrgIdentity): string => {
  const root = `/${encodeURIComponent(target.slug)}`;
  if (!raw || !SAME_ORIGIN_PATH_RE.test(raw)) return root;

  let url: URL;
  try {
    url = new URL(raw, RESOLVE_BASE);
  } catch {
    return root;
  }
  if (url.origin !== RESOLVE_BASE) return root;

  const [first, ...rest] = url.pathname.split("/").filter(Boolean);
  if (!segmentNamesOrganization(parseOrgSegment(first), target)) return root;

  const query = url.search
    .slice(1)
    .split("&")
    .filter((pair) => pair && queryParamName(pair) !== COMPANY_PARAM)
    .join("&");

  return `${root}${rest.length ? `/${rest.join("/")}` : ""}${query ? `?${query}` : ""}`;
};
