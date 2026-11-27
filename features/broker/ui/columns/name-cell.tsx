"use client";

import { HoverPrefetchLink } from "@/shared/ui";

import type { BrokerRow } from "@/entities/broker";
import type { BrokerColumnActions } from "./types";

interface NameCellProps {
  row: { original: BrokerRow };
  actions: BrokerColumnActions;
}

/**
 * The broker's name, itself the link to their detail page. No hover-only
 * "Open" button beside it: the broker is what this table is about, so the name
 * is the click target — same as the truck number on Fleet > Trucks.
 */
export function NameCell({ row, actions }: NameCellProps) {
  const { id, name } = row.original;

  return (
    <HoverPrefetchLink
      href={actions.brokerHref(id)}
      // The row is not clickable today, but tables here grow row handlers — a
      // link that also triggered one would navigate twice.
      onClick={(event) => event.stopPropagation()}
      className="block min-w-0 truncate pr-2 font-medium hover:text-primary hover:underline [text-underline-position:from-font]"
    >
      {name}
    </HoverPrefetchLink>
  );
}
