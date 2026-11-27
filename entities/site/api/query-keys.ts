import { createQueryKeys } from "@/shared/api/create-query-keys";

/**
 * Company sites (`/settings/sites`) — every key starts with `useScopeKey()`:
 * the list is the selected companies' sites. A write invalidates `all`.
 */
export const siteKeys = createQueryKeys("site");
