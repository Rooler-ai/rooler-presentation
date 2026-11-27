"use client";

import { dispatcherKeys } from "@/entities/dispatcher";
import { OwnerActivityFeed, type OwnerActivityCategoryDef } from "@/entities/event-log";
import { useScopeKey } from "@/shared/tenancy";
import {
  IconEdit02,
  IconPhone,
  IconShieldTick,
  IconStar01,
  IconTag01,
  IconUserPlus01,
  IconUsers01,
} from "@/shared/ui/icons";

import {
  DISPATCHER_ACTIVITY_CATEGORIES,
  type DispatcherActivityCategory,
} from "../../lib/dispatcher-activity";

const GLYPHS: Record<DispatcherActivityCategory, OwnerActivityCategoryDef["icon"]> = {
  rating: IconStar01,
  phone: IconPhone,
  tags: IconTag01,
  drivers: IconUserPlus01,
  teams: IconUsers01,
  membership: IconShieldTick,
  updates: IconEdit02,
};

/** The chips with their rail glyphs. */
const CATEGORIES: readonly OwnerActivityCategoryDef<DispatcherActivityCategory>[] =
  DISPATCHER_ACTIVITY_CATEGORIES.map((category) => ({ ...category, icon: GLYPHS[category.key] }));

/**
 * The member's event log on the Activity tab (BAC-517) — the shared feed in
 * the truck's and the work order's design (chips, a glyph rail, "Load more"),
 * keyed under the dispatcher root: the rail's rating / phone PATCH and its tag
 * attach / detach refresh it (`useUpdateDispatcherMutation`, the details card's
 * `TagControl onChanged`), as do the member's role / access writes. Team and
 * driver-assignment writes happen on other pages and show on the next mount
 * once the feed is stale.
 */
export function DispatcherActivityFeed({ dispatcherUuid }: { dispatcherUuid: string }) {
  const scopeKey = useScopeKey();
  return (
    <OwnerActivityFeed
      ownerType="dispatchers"
      ownerUuid={dispatcherUuid}
      queryKey={dispatcherKeys.activity(scopeKey, dispatcherUuid)}
      categories={CATEGORIES}
      className="xl:min-h-full"
    />
  );
}
