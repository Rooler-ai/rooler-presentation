import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * TanStack Query keys owned by the `email` entity.
 *
 * The grants key lives here, not in `features/email`, because the grant list
 * is genuinely cross-feature — live-board rows, the chat widget and the email
 * feature all read it — and a second key over the same endpoint is how the
 * list ended up being fetched twice under two caches in the first place.
 */
const GRANTS_ROOT = ["email", "grants"] as const;

export const emailGrantKeys = {
  /** Every scope's grant list — the prefix for invalidation and realtime patches. */
  root: GRANTS_ROOT,
  /**
   * One scope's list. The endpoint answers for the companies the request
   * carries (`X-Company-IDs`), so a scope change must not read the previous
   * scope's accounts — an empty list there showed a connected account as
   * disconnected.
   */
  list: (scopeKey: QueryScope) => [...GRANTS_ROOT, scopeKey ?? "none"] as const,
};

/**
 * Email thread attributes — the tracked-thread list, shared with live-board.
 * The threads tracked are the selected companies', so the snapshot is scoped;
 * `root` is the prefix the organization-change sweep uses.
 */
export const emailAttributeKeys = {
  root: ["email", "attributes"] as const,
  all: (scopeKey: QueryScope) => [...emailAttributeKeys.root, scopeKey ?? "none"] as const,
};
