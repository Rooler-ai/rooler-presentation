"use client";

import { HoverPrefetchLink } from "@/shared/ui";

import type { DriverRow } from "../../model/driver";

/** The Trucks number cell's look: the record this table is about, not a cross-link. */
const NAME_LINK_CLASS =
  "block min-w-0 truncate pr-2 text-sm font-medium hover:text-primary hover:underline [text-underline-position:from-font]";

/**
 * The name, the link to the driver's page. An onboarding hiring case has no
 * driver page yet — it opens the case instead. The seat, the type and whether
 * the driver can drive are their own columns.
 */
export function FullNameCell({
  row,
  driverHref,
}: {
  row: DriverRow;
  driverHref: (driverId: string) => string;
}) {
  const href =
    row.rowKind === "hiring_case"
      ? row.hiringCaseUuid
        ? `/hr/candidates/${row.hiringCaseUuid}`
        : null
      : driverHref(row.id);
  if (!href)
    return <span className="block min-w-0 truncate text-sm font-medium">{row.fullName}</span>;
  return (
    // The row has its own handlers; a link that also fired one would navigate twice.
    <HoverPrefetchLink
      href={href}
      onClick={(event) => event.stopPropagation()}
      className={NAME_LINK_CLASS}
    >
      {row.fullName}
    </HoverPrefetchLink>
  );
}
