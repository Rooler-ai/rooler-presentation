"use client";

import { useState } from "react";

import { ScopedLink, type ScopedLinkProps } from "./scoped-link";

/**
 * `ScopedLink` that prefetches only once the pointer (or keyboard focus)
 * shows intent — the drop-in for any link that repeats per row.
 *
 * A plain `<Link>` prefetches its route the moment it scrolls into view. One
 * link is nothing; a table column of them is a request per visible row on
 * every open and every scroll — each one through the proxy, the AuthKit session
 * check and the tenant layout — for detail pages that are dynamic and have no
 * `loading.tsx`, so the prefetch buys the navigation almost nothing. (Production
 * only: dev never prefetches, which is why this does not show up locally.)
 *
 * `prefetch={false}` until hover/focus, then `null` hands the link back to
 * Next's default, so the page is already on its way by the time of the click.
 * This is the recipe from the Next.js prefetching guide.
 *
 * Keep a plain `<ScopedLink>` for one-off links (a "New …" button, navigation)
 * — eager prefetch is what makes those feel instant.
 */
export function HoverPrefetchLink({
  onMouseEnter,
  onFocus,
  ...props
}: Omit<ScopedLinkProps, "prefetch">) {
  const [intent, setIntent] = useState(false);

  return (
    <ScopedLink
      {...props}
      prefetch={intent ? null : false}
      onMouseEnter={(event) => {
        setIntent(true);
        onMouseEnter?.(event);
      }}
      onFocus={(event) => {
        setIntent(true);
        onFocus?.(event);
      }}
    />
  );
}
