"use client";

import { HoverPrefetchLink } from "@/shared/ui";

interface TrailerNumberCellProps {
  value: string;
  /** The trailer's detail page — a real href, so the row opens in a new tab too. */
  href: string;
}

/**
 * The trailer number, itself the link to the trailer's detail page. No
 * hover-only "Open" button: the trailer is what this table is about, so its
 * number is the click target rather than an affordance beside it.
 */
export function TrailerNumberCell({ value, href }: TrailerNumberCellProps) {
  return (
    <HoverPrefetchLink
      href={href}
      // The row is not clickable today, but tables here grow row handlers —
      // a link that also triggered one would navigate twice.
      onClick={(event) => event.stopPropagation()}
      className="block min-w-0 truncate pr-2 font-medium hover:text-primary hover:underline [text-underline-position:from-font]"
    >
      {value}
    </HoverPrefetchLink>
  );
}
