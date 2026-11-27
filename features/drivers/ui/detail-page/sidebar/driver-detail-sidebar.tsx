"use client";

import type { ReactNode } from "react";

import type { DriverRead } from "@/shared/api/generated/models";
import { NotesActivityTabs, ReportingBoundary } from "@/shared/ui";

import { DriverAiInsightsCard } from "./driver-ai-insights-card";
import {
  DriverPersonalDetailsCard,
  DriverPersonalDetailsCardSkeleton,
} from "./driver-personal-details-card";

/**
 * Right sidebar of the driver detail page (Figma 1389:104147). Rendered
 * outside the tab switch so it persists across every section tab. Personal
 * details, the AI briefing, the Documents checklist (`documentsSlot` — the
 * shared document-slots rail card, injected from the route: a feature may not
 * import a widget), then notes & activity — the truck and trailer rails' order.
 * All but the personal details need only the uuid, so they load beside the
 * driver; until it arrives (`driver` null) that card is a skeleton.
 */
export function DriverDetailSidebar({
  driverUuid,
  driver,
  documentsSlot,
}: {
  driverUuid: string;
  driver: DriverRead | null;
  documentsSlot?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      {driver ? (
        <DriverPersonalDetailsCard driver={driver} />
      ) : (
        <DriverPersonalDetailsCardSkeleton />
      )}
      <DriverAiInsightsCard driverUuid={driverUuid} driver={driver} />
      {documentsSlot ? (
        <ReportingBoundary name="driver-rail-documents" variant="compact" fallbackClassName="h-40">
          {documentsSlot}
        </ReportingBoundary>
      ) : null}
      {/* Files live in the page's Documents tab — no Files pill here. */}
      <NotesActivityTabs
        ownerUuid={driverUuid}
        ownerType="drivers"
        className="flex-1 bg-surface px-4 pt-3 pb-4"
      />
    </div>
  );
}
