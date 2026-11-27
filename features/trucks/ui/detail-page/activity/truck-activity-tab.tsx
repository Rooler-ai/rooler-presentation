"use client";

import { OwnerActivityFeed, type OwnerActivityCategoryDef } from "@/entities/event-log";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { NotesRailCard, ReportingBoundary } from "@/shared/ui";
import { IconEdit02, IconFile06, IconRefreshCw, IconUserCheck01 } from "@/shared/ui/icons";
import { useScopeKey } from "@/shared/tenancy";

import { trucksKeys } from "../../../api/query-keys";
import { TRUCK_ACTIVITY_CATEGORIES, type TruckActivityCategory } from "../../../lib/truck-activity";

const GLYPHS: Record<TruckActivityCategory, OwnerActivityCategoryDef["icon"]> = {
  assignments: IconUserCheck01,
  status: IconRefreshCw,
  files: IconFile06,
  updates: IconEdit02,
};

/** The chips with their rail glyphs. */
const CATEGORIES: readonly OwnerActivityCategoryDef<TruckActivityCategory>[] =
  TRUCK_ACTIVITY_CATEGORIES.map((category) => ({ ...category, icon: GLYPHS[category.key] }));

/** The truck's event log in the candidate Activity design (main column) — the shared feed. */
function TruckActivityFeed({ truckUuid }: { truckUuid: string }) {
  const scopeKey = useScopeKey();
  return (
    <OwnerActivityFeed
      ownerType="trucks"
      ownerUuid={truckUuid}
      // Under the truck's own root, so every truck write refreshes it.
      queryKey={trucksKeys.activity(scopeKey, truckUuid)}
      categories={CATEGORIES}
      className="xl:min-h-full"
    />
  );
}

/**
 * The truck page's Activity tab — what the Main sidebar's Activity | Notes
 * switcher used to hold, laid out like the candidate page's Activity tab: the
 * event-log feed in the main column, the truck's notes (threads, composer)
 * in the rail. Each column scrolls on its own from `xl`.
 */
export function TruckActivityTab({ truckUuid }: { truckUuid: string }) {
  return (
    <DetailTabColumns rail={<NotesRailCard ownerUuid={truckUuid} ownerType="trucks" />}>
      <ReportingBoundary name="truck-activity" variant="compact" fallbackClassName="h-64">
        <TruckActivityFeed truckUuid={truckUuid} />
      </ReportingBoundary>
    </DetailTabColumns>
  );
}
