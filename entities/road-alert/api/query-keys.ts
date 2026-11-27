import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

import type { RoadAlertOwner } from "../model/road-alert";

const base = createQueryKeys("road-alerts");

/**
 * Road alert lists. `byOwner` is one record's history — the load page's tab,
 * its map pins and its pill badge share the load's key; the truck page's card
 * has the truck's. `lists(scopeKey)` is the prefix to invalidate them all.
 */
export const roadAlertKeys = {
  ...base,
  byOwner: (scopeKey: QueryScope, owner: RoadAlertOwner) =>
    base.list(scopeKey, { owner: owner.type, uuid: owner.uuid }),
};
