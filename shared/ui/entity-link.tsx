"use client";

import type { MouseEvent, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { IconArrowNarrowUpRight } from "@/shared/ui/icons";

import { HoverPrefetchLink } from "./hover-prefetch-link";

/**
 * Cross-link to an entity's detail page (Figma 1948:151639): primary-colored
 * underlined value with the arrow revealed on hover. Drop it wherever a detail
 * view shows another entity the user can navigate to. Clicks don't bubble, so
 * it is safe inside clickable rows.
 *
 * The caller supplies the href — app-relative (`/fleet/trucks/{uuid}`; the
 * link scopes it to the organization and the selection, `ScopedLink`) or
 * already scoped. For a target whose page honours `?from=` (its back arrow
 * returns to wherever you came from), build it with the matching helper on
 * `useEntityDetailUrlOpeners` rather than by hand: `truckPageHref(uuid)`. A
 * hand-built path drops `?from=` and strands the back arrow on that entity's
 * list page.
 *
 * Prefetches on hover, not on sight: these links repeat down table columns
 * (the live board renders one per driver), and an eager `<Link>` there fires a
 * request per visible row — see {@link HoverPrefetchLink}.
 */
const entityLinkClassName =
  "group/entity-link inline-flex min-w-0 items-center gap-1 text-sm/5 font-medium text-primary underline [text-underline-position:from-font]";

const EntityLinkArrow = () => (
  <IconArrowNarrowUpRight
    className="size-4 shrink-0 opacity-0 transition-opacity group-hover/entity-link:opacity-100"
    aria-hidden="true"
  />
);

export function EntityLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <HoverPrefetchLink
      href={href}
      onClick={(event) => event.stopPropagation()}
      className={cn(entityLinkClassName, className)}
    >
      <span className="truncate">{children}</span>
      <EntityLinkArrow />
    </HoverPrefetchLink>
  );
}

/**
 * {@link EntityLink}'s look for a target reached through a callback rather
 * than a plain href (e.g. an opener off `useEntityDetailUrlOpeners` that has
 * to build the `?from=` back-link at click time). Prefer the real link where
 * an href is available — it opens in a new tab and previews on hover.
 */
export function EntityLinkButton({
  onClick,
  children,
  className,
  ariaLabel,
}: {
  onClick: (event: MouseEvent) => void;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={(event) => {
        event.stopPropagation();
        onClick(event);
      }}
      className={cn(entityLinkClassName, "cursor-pointer text-left", className)}
    >
      <span className="truncate">{children}</span>
      <EntityLinkArrow />
    </button>
  );
}
