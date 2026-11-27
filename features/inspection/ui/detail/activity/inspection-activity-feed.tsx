"use client";

import { OwnerActivityFeed, type OwnerActivityCategoryDef } from "@/entities/event-log";
import { useScopeKey } from "@/shared/tenancy";
import {
  IconAlertTriangle,
  IconBuilding07,
  IconCheck,
  IconEdit02,
  IconFile06,
  IconShield02,
  IconTool01,
} from "@/shared/ui/icons";

import { inspectionsKeys } from "../../../api/query-keys";
import {
  INSPECTION_ACTIVITY_CATEGORIES,
  type InspectionActivityCategory,
} from "../../../lib/inspection-activity";

const GLYPHS: Record<InspectionActivityCategory, OwnerActivityCategoryDef["icon"]> = {
  repairs: IconTool01,
  signature: IconCheck,
  state: IconBuilding07,
  violations: IconAlertTriangle,
  dataqs: IconShield02,
  files: IconFile06,
  updates: IconEdit02,
};

const CATEGORIES: readonly OwnerActivityCategoryDef<InspectionActivityCategory>[] =
  INSPECTION_ACTIVITY_CATEGORIES.map((category) => ({ ...category, icon: GLYPHS[category.key] }));

/**
 * The inspection's Activity tab (main column): its event log in the claim /
 * candidate Activity design — the shared `OwnerActivityFeed` the truck uses.
 * No filter chips, as on the claim: the categories (repairs, signature,
 * state, violations, DataQs, files) pick each entry's glyph. The rail beside
 * it stays the inspection's, as on the claim.
 */
export function InspectionActivityFeed({ inspectionUuid }: { inspectionUuid: string }) {
  const scopeKey = useScopeKey();
  return (
    <OwnerActivityFeed
      ownerType="inspections"
      ownerUuid={inspectionUuid}
      queryKey={inspectionsKeys.activity(scopeKey, inspectionUuid)}
      categories={CATEGORIES}
      filterable={false}
      className="xl:min-h-full"
    />
  );
}
