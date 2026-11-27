"use client";

import { OwnerActivityFeed, type OwnerActivityCategoryDef } from "@/entities/event-log";
import { useScopeKey } from "@/shared/tenancy";
import {
  IconCurrencyDollarCircle,
  IconEdit02,
  IconFile06,
  IconRefreshCw,
  IconTool01,
} from "@/shared/ui/icons";

import { workOrdersKeys } from "../../api/query-keys";
import {
  WORK_ORDER_ACTIVITY_CATEGORIES,
  type WorkOrderActivityCategory,
} from "../../lib/work-order-activity";

const GLYPHS: Record<WorkOrderActivityCategory, OwnerActivityCategoryDef["icon"]> = {
  files: IconFile06,
  money: IconCurrencyDollarCircle,
  lines: IconTool01,
  status: IconRefreshCw,
  updates: IconEdit02,
};

/** The chips with their rail glyphs. */
const CATEGORIES: readonly OwnerActivityCategoryDef<WorkOrderActivityCategory>[] =
  WORK_ORDER_ACTIVITY_CATEGORIES.map((category) => ({ ...category, icon: GLYPHS[category.key] }));

/**
 * The work order's event log on the Activity tab — the shared feed in the
 * truck's and the crash's design (chips, a glyph rail, "Load more"), keyed
 * under the work orders root so every work order write refreshes it.
 */
export function WorkOrderActivityFeed({ workOrderUuid }: { workOrderUuid: string }) {
  const scopeKey = useScopeKey();
  return (
    <OwnerActivityFeed
      ownerType="work_orders"
      ownerUuid={workOrderUuid}
      queryKey={workOrdersKeys.activity(scopeKey, workOrderUuid)}
      categories={CATEGORIES}
      className="xl:min-h-full"
    />
  );
}
