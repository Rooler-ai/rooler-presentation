"use client";

import { HoverPrefetchLink } from "@/shared/ui";

import type { VendorRow } from "@/entities/vendor";
import type { VendorColumnActions } from "./types";

interface NameCellProps {
  row: { original: VendorRow };
  actions: VendorColumnActions;
}

/**
 * The vendor's name, itself the link to their detail page. No hover-only
 * "Open" button beside it: the vendor is what this table is about, so the name
 * is the click target — same as the truck number on Fleet > Trucks.
 */
export function NameCell({ row, actions }: NameCellProps) {
  const { id, name } = row.original;

  return (
    <HoverPrefetchLink
      href={actions.vendorHref(id)}
      // The row is not clickable today, but tables here grow row handlers — a
      // link that also triggered one would navigate twice.
      onClick={(event) => event.stopPropagation()}
      className="block min-w-0 truncate pr-2 font-medium hover:text-primary hover:underline [text-underline-position:from-font]"
    >
      {name}
    </HoverPrefetchLink>
  );
}
