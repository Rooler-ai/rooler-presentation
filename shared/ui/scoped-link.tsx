"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

import {
  resolveScopedHref,
  useCompanySelection,
  useOrgOptional,
  type CompanySelection,
} from "@/shared/tenancy";

export type ScopedLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  /**
   * App-relative path (`/loads/123?tab=info#top`): prefixed with the page's
   * organization and carrying its company selection. An external URL, a
   * page-relative `?query` / `#hash`, a global route (`/login`) or a path
   * already under the organization is rendered as given.
   */
  href: string;
  /** Target other companies than the page's selection (one company's page from an all-companies list). */
  company?: CompanySelection;
};

/**
 * Under `/[org]`: the href resolved against the organization and the URL's
 * selection. A separate component so the global branch below never calls
 * `useSearchParams()` — on a prerendered route (`/login`, `/driver-app`)
 * that hook needs its own `<Suspense>`, or `next build` fails.
 */
const TenantLink = ({
  href,
  company,
  orgSlug,
  ...props
}: ScopedLinkProps & { orgSlug: string }) => {
  const selection = useCompanySelection();
  return <Link {...props} href={resolveScopedHref(orgSlug, href, company ?? selection)} />;
};

/**
 * `next/link` for the app: the one raw `next/link` outside `shared/ui` is
 * none (ESLint), so no link can drop the organization or the company
 * selection. Outside `/[org]` (a global route, the root providers) there is
 * no organization and the href is rendered as given — only external and
 * global hrefs make sense there. Prefetching is `next/link`'s; a link that
 * repeats per row is `HoverPrefetchLink`.
 */
export function ScopedLink(props: ScopedLinkProps) {
  const org = useOrgOptional();
  if (!org) {
    const { href, company: _company, ...rest } = props;
    return <Link {...rest} href={href} />;
  }
  return <TenantLink {...props} orgSlug={org.slug} />;
}
