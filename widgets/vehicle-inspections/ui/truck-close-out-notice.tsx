"use client";

import { useTruckInspectionSummaryQuery } from "@/features/inspection";
import { cn } from "@/shared/lib/cn";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconArrowNarrowRight } from "@/shared/ui/icons";

import {
  closeOutNoticeLine,
  closeOutNoticeOthersLine,
  repairsDueCloseOuts,
} from "../model/close-out-notice";

/**
 * The notice over a page about a truck whose roadside inspection still has
 * defects to fix (Figma 6559:143858, the work order page): the most pressing
 * open close-out as one sentence, how many more inspections wait under it, and
 * the arrow to that inspection's close-out. Reads the truck page's
 * `GET /trucks/{uuid}/inspection-summary`; nothing renders while loading, on
 * error (the axios interceptor reports it) or when no repairs are due.
 */
export function TruckCloseOutNotice({
  truckUuid,
  className,
}: {
  truckUuid: string;
  className?: string;
}) {
  const { data: summary } = useTruckInspectionSummaryQuery(truckUuid);

  const due = repairsDueCloseOuts(summary?.open_close_outs ?? []);
  const featured = due[0];
  if (!featured) return null;
  const others = closeOutNoticeOthersLine(due.length - 1);

  return (
    <div className={cn("bg-surface p-3", className)}>
      <div className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-surface-card py-2 pr-2 pl-3">
        <div className="flex min-w-0 flex-col">
          <p className="text-sm/5 font-medium text-label">{closeOutNoticeLine(featured)}</p>
          {others ? (
            <p className="text-xs/[18px] font-medium text-label-tertiary">{others}</p>
          ) : null}
        </div>
        <Button asChild variant="outline" size="icon" className="shrink-0 rounded-xl text-primary">
          <ScopedLink
            href={`/safety/inspection/${featured.inspection_uuid}#close-out`}
            aria-label="Open the inspection's close-out"
          >
            <IconArrowNarrowRight className="size-4" aria-hidden="true" />
          </ScopedLink>
        </Button>
      </div>
    </div>
  );
}
