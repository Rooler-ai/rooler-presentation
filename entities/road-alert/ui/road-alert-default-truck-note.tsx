"use client";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { EntityLink } from "@/shared/ui";
import { IconInfoCircle } from "@/shared/ui/icons";

/**
 * "These alerts were judged against a stand-in truck": the phone did not have
 * this truck's dimensions, so a clearance or weight warning may be wrong for
 * it. Sends the office to the truck to fill them in (the trailer's are reached
 * from there). Without `truckUuids` — on the truck's own page — it is the
 * sentence alone.
 */
export function RoadAlertDefaultTruckNote({
  truckUuids = [],
  className,
}: {
  truckUuids?: readonly string[];
  className?: string;
}) {
  const { truckPageHref } = useEntityDetailUrlOpeners();
  const links = truckUuids
    .map((uuid) => ({ uuid, href: truckPageHref(uuid) }))
    .filter((link) => link.href !== "#");

  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-2 rounded-xl bg-accent-orange/10 px-3 py-2.5 text-[13px]/5 font-medium text-label",
        className,
      )}
    >
      <IconInfoCircle className="mt-px size-4.5 shrink-0 text-accent-orange" aria-hidden="true" />
      <p className="flex min-w-0 flex-wrap items-center gap-x-2">
        <span>
          Checked against a default truck — fill in this truck&apos;s and trailer&apos;s dimensions.
        </span>
        {links.map((link, index) => (
          <EntityLink key={link.uuid} href={link.href} className="text-[13px]/5">
            {links.length > 1 ? `Open truck ${index + 1}` : "Open truck"}
          </EntityLink>
        ))}
      </p>
    </div>
  );
}
