"use client";

import type { InspectionListItem } from "@/shared/api/generated/models";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { ReportingBoundary, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { ResponsiveDetailShell } from "@/shared/ui/detail-shell";

import { InspectionRowDetail } from "../inspection-row-detail";

/**
 * One inspection at a glance, from the table's eye button — the analytics
 * safety record's expanded row (SMS points, facts, equipment, violations with
 * codes, OOS tags, severity and points math), drawn from
 * `GET /safety/inspections/{uuid}`. The full record stays a row click away.
 */
export function InspectionPreviewSheet({
  inspection,
  onClose,
}: {
  inspection: InspectionListItem | null;
  onClose: () => void;
}) {
  const isMobile = useIsMobile();
  const title = inspection?.report_number ? `Inspection ${inspection.report_number}` : "Inspection";

  return (
    <ResponsiveDetailShell
      isMobile={isMobile}
      open={inspection !== null}
      onCloseAction={onClose}
      sheetAriaTitle={title}
      sheetClassName="!w-full sm:!max-w-[640px]"
      sheetBodyClassName="px-4 pt-3 pb-4"
    >
      {inspection ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <h2 className="truncate text-lg/7 font-medium text-label">{title}</h2>
            <Button asChild variant="outline" className="h-9 rounded-[10px]">
              <ScopedLink href={`/safety/inspection/${inspection.uuid}`}>
                Open the record
              </ScopedLink>
            </Button>
          </div>
          <ReportingBoundary name="safety-inspection-preview" variant="compact">
            <InspectionRowDetail uuid={inspection.uuid} />
          </ReportingBoundary>
        </div>
      ) : null}
    </ResponsiveDetailShell>
  );
}
