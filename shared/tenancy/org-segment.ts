import { isUuid } from "@/shared/lib/uuid";

/**
 * First path segments owned by global (tenant-less) routes, the framework and
 * the static files the proxy serves without a session. They can never be an
 * organization slug, so `/login` is never read as "the org called login" and
 * an organization named `assets` is a deliberate 404 instead of an unproxied
 * page. Keep in sync with the top-level folders of `app/` that are not
 * `[org]` and with the exclusions of `proxy.ts`'s matcher (`proxy.test.ts`
 * pins the second) — and only those: a page under the organization
 * (`/{org}/settings`) must NOT be listed, or `resolveScopedHref` would take
 * its app-relative path for a global route and leave it unscoped.
 */
export const ORG_SEGMENT_RESERVED: ReadonlySet<string> = new Set([
  "app",
  "login",
  "callback",
  "forgot-password",
  "reset-password",
  "forbidden",
  "sign-in-error",
  "api",
  // Stripe's return URLs are a backend env default — `{FRONTEND_URL}/billing?status=…`:
  // `app/billing/page.tsx` forwards them to the organization's Billing page.
  "billing",
  // Public driver landing page — a driver has no tenant view.
  "driver-app",
  // Next's static assets: a client-side reader of `location.pathname` must
  // never take `/_next/...` for a tenant.
  "_next",
  // Public referral landing/apply pages (/r/{code}) — not a tenant.
  "r",
  // Served without a session by the proxy's matcher: `public/` folders, the
  // assetPrefix'ed chunks and the PostHog ingestion rewrite.
  "assets",
  "logos",
  "origin",
  "svg",
  "template-catalog-previews",
  "web-static",
  "ingest",
]);

/**
 * The organization the first path segment names. A slug is the canonical
 * form; a uuid is accepted so the layout can redirect it to the slug (old
 * bookmarks, support links built from ids).
 */
export type OrgSegment =
  | { readonly kind: "slug"; readonly slug: string }
  | { readonly kind: "uuid"; readonly uuid: string };

// Slug charset only (DNS-label-like, up to 63 chars): rejects static files
// (`favicon.ico`), encoded junk and spaces without enumerating them.
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}$/i;

/** Reserved words, empty and junk → `null`; a uuid → `uuid` (lower-cased); otherwise `slug`. */
export const parseOrgSegment = (segment: string | null | undefined): OrgSegment | null => {
  if (!segment) return null;
  // Next routes are case-sensitive, but `/Login` must still not become an org.
  if (ORG_SEGMENT_RESERVED.has(segment.toLowerCase())) return null;
  // Lower-cased so `/A1B2…` and `/a1b2…` resolve to the same organization.
  if (isUuid(segment)) return { kind: "uuid", uuid: segment.toLowerCase() };
  if (SLUG_RE.test(segment)) return { kind: "slug", slug: segment };
  return null;
};

/**
 * The org segment of an app pathname or href (`/acme/loads`, `/acme?x#y` →
 * slug `acme`); `null` outside `/[org]`. The query and the fragment are cut
 * first, so a link `scopedHref` built with a hash still reads as tenant.
 */
export const orgSegmentFromPathname = (pathname: string | null | undefined): OrgSegment | null =>
  parseOrgSegment(pathname?.split(/[?#]/)[0]?.split("/").find(Boolean));

/**
 * Does the segment name this organization — its slug (any case: Next routes
 * are case-sensitive, but the slug is an identifier) or its uuid (the layout
 * accepts a uuid and redirects it)? A legacy company uuid or another
 * organization's slug does not. `false` while the organization is unknown.
 */
export const segmentNamesOrganization = (
  segment: OrgSegment | null | undefined,
  organization: { readonly uuid: string; readonly slug: string } | null | undefined,
): boolean => {
  if (!segment || !organization?.uuid || !organization.slug) return false;
  return segment.kind === "slug"
    ? segment.slug.toLowerCase() === organization.slug.toLowerCase()
    : segment.uuid === organization.uuid.toLowerCase();
};
