import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

import type { ContactsListParams } from "../model/types";

const base = createQueryKeys("contact");

/** TanStack Query key factory для контактов (единая точка инвалидации). */
export const contactKeys = {
  ...base,
  list: (scopeKey: QueryScope, params: ContactsListParams) => base.list(scopeKey, params),
};
