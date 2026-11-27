"use client";

import { usePathname, useSearchParams } from "next/navigation";

import type { OverviewBanner } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";

import { TRUCK_DETAIL_TAB_PARAM } from "../truck-detail-page-tabs";
import { useScopeKey } from "@/shared/tenancy";
import { ScopedLink } from "@/shared/ui";

/**
 * The roadside-inspection banner under the truck header (§35): shown while an
 * inspection on this truck still needs its repairs or the signed report. The
 * server writes the sentence ("The Oct 13 roadside inspection found 2 defects…
 * sign the report by Oct 28.", deadline included). Figma 1686:122945: a tinted
 * strip — red with a solid red action once `certify_by` passed, amber with
 * the primary action until then — the sentence over a small tertiary line,
 * the action on the right.
 *
 * "Open the inspection" goes to the inspection's page, scrolled to its §36
 * close-out (repairs + the signed report). When more than one inspection is
 * open, "They are on the Inspections tab" links to that tab of this page —
 * the other query params kept — for members who can read inspections (the
 * tab's own permission).
 */
export function TruckInspectionBanner({ banner }: { banner: OverviewBanner }) {
  const scopeKey = useScopeKey();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const canReadInspections = useCan(PERMISSIONS.INSPECTION_READ);
  const more = banner.open_inspections - 1;

  const inspectionsTabHref = (() => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(TRUCK_DETAIL_TAB_PARAM, "inspections");
    return `${pathname}?${params.toString()}`;
  })();

  return (
    <section className="bg-surface px-3 pt-1" aria-label="Roadside inspection">
      <div
        className={cn(
          "flex flex-col gap-2 rounded-[14px] border border-line py-2 pr-2 pl-3 sm:flex-row sm:items-center",
          banner.overdue ? "bg-accent-red/10" : "bg-accent-orange/10",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-sm/5 font-medium text-label">{banner.text}</p>
          {more > 0 ? (
            <p className="text-xs/4.5 font-medium text-label-tertiary">
              {more === 1
                ? "1 more inspection also needs repairs."
                : `${more} more inspections also need repairs.`}{" "}
              {canReadInspections ? (
                <ScopedLink
                  href={inspectionsTabHref}
                  className="underline underline-offset-2 hover:text-label"
                >
                  They are on the Inspections tab.
                </ScopedLink>
              ) : (
                "They are on the Inspections tab."
              )}
            </p>
          ) : null}
        </div>
        {scopeKey ? (
          <Button
            asChild
            className={cn(
              "h-9 shrink-0 self-start rounded-[10px] px-3 sm:self-auto",
              banner.overdue && "bg-accent-red text-white hover:bg-accent-red/90",
            )}
          >
            <ScopedLink href={`/safety/inspection/${banner.inspection_uuid}#close-out`}>
              Open the inspection
            </ScopedLink>
          </Button>
        ) : null}
      </div>
    </section>
  );
}
