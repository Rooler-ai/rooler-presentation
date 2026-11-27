import { isUuid } from "@/shared/lib/uuid";
import { ALL_COMPANIES, type CompanySelection } from "./company-selection";
import { ORG_SEGMENT_RESERVED } from "./org-segment";
import { scopedHref } from "./scoped-href";

/** A URL with a scheme (`https:`, `mailto:`, `tel:`) or a protocol-relative `//host`. */
const EXTERNAL_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

const firstSegment = (href: string): string | undefined =>
  href.split(/[?#]/)[0]?.split("/").find(Boolean);

/**
 * Whether `href` is an app-relative tenant path that `scopedHref` should
 * prefix. Left alone: an external URL, a page-relative `?query` / `#hash`, a
 * global route (first segment in `ORG_SEGMENT_RESERVED` — `/login`,
 * `/driver-app` — or a static file like `/favicon.ico`), a path already under
 * this organization (scoping twice is a no-op, so a fully built href can be
 * handed to `<ScopedLink>`), and a legacy `/{companyUuid}/…` link (the `[org]`
 * layout redirects it; a prefix would 404 it). `/` is the organization's root.
 */
export const isScopablePath = (href: string, orgSlug: string): boolean => {
  if (href === "" || EXTERNAL_RE.test(href) || href.startsWith("?") || href.startsWith("#")) {
    return false;
  }
  const segment = firstSegment(href);
  if (segment === undefined) return true;
  const lower = segment.toLowerCase();
  if (ORG_SEGMENT_RESERVED.has(lower) || lower === orgSlug.toLowerCase()) return false;
  if (isUuid(segment)) return false;
  // A static file (`favicon.ico`) is served from the root, never a page.
  return !lower.includes(".");
};

/**
 * `scopedHref` for an href that may not be a tenant path: an app-relative
 * path is prefixed with the organization and carries the selection,
 * everything else comes back untouched (`isScopablePath`). No organization
 * (`null` on a global route, `""` outside the provider in production) →
 * untouched as well, so a global page's links keep working.
 */
export const resolveScopedHref = (
  orgSlug: string | null | undefined,
  href: string,
  selection: CompanySelection = ALL_COMPANIES,
): string =>
  orgSlug && isScopablePath(href, orgSlug) ? scopedHref(orgSlug, href, selection) : href;
