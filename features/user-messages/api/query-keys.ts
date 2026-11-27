/**
 * User-messages TanStack Query key factory — public contract of the feature.
 *
 * Scoped by company like every other slice even though the templates are
 * *personal*: the same user can hold different templates per tenant, and the
 * list endpoint resolves them from the active company context.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("user-messages");

export const userMessageKeys = {
  ...base,
  /** Allowed variables + filters for the editor (`/variables/available`). */
  variables: (scopeKey: QueryScope) => base.sub(scopeKey, "variables"),
};
