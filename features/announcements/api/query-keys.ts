/**
 * Announcements TanStack Query key factory. The read is not company-scoped on
 * the backend, but the key still starts with the scope: an organization switch
 * must not serve another organization's announcements from the cache.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("announcements");

export const announcementsKeys = {
  ...base,
  /** Cross-scope prefix, for invalidation only — the realtime nudge has no scope of its own. */
  root: () => ["announcements"] as const,
  /** `GET /announcements/active?theme=` — the theme decides which HTML comes back. */
  active: (scopeKey: QueryScope, theme: "light" | "dark") => base.sub(scopeKey, "active", theme),
};
