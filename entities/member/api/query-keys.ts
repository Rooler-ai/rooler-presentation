import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const SCOPE = "members";
const base = createQueryKeys(SCOPE);

/**
 * Member query-key factory. `/core/users` and `/core/members/*` are org-owned
 * and selection-independent, but the keys still carry the scope key like every
 * other slice — a `?company=` change refetches them harmlessly. A role or
 * access change made under one selection must not leave another selection's
 * partition stale, which is what `root()` is for.
 */
export const memberEntityKeys = {
  ...base,
  /** Cross-scope prefix — invalidations only, never a query key. */
  root: () => [SCOPE] as const,
  /** `GET /core/members/{uuid}/companies`. */
  companies: (scopeKey: QueryScope, userUuid: string) => base.sub(scopeKey, "companies", userUuid),
  /** `GET /core/members/invitations` — every list variant of the scope. */
  invitations: (scopeKey: QueryScope) => base.sub(scopeKey, "invitations"),
  invitationList: (scopeKey: QueryScope, params: object) =>
    base.sub(scopeKey, "invitations", params),
};
