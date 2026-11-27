/**
 * Document slots TanStack Query key factory — public contract. One tab per
 * owner: `[..."document-slots", scopeKey, owner.type, owner.uuid]`.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

import type { DocumentSlotsOwner } from "../model/owner";

const base = createQueryKeys("document-slots");

export const documentSlotsKeys = {
  ...base,
  /** One owner's Documents tab (`GET /{trucks|trailers}/{uuid}/document-slots`). */
  tab: (scopeKey: QueryScope, owner: DocumentSlotsOwner) =>
    base.sub(scopeKey, owner.type, owner.uuid),
};
