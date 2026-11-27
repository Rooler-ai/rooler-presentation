import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("score-settings");

/**
 * `GET /scores/settings` — one cache entry for the whole settings object (operating
 * weights, the hiring and safety scores per position type, the driver app
 * switches), shared by both tabs of Administration › Scoring so a save on one is
 * seen on the other. One company: the page is `RequireSingleCompany`.
 */
export const scoreSettingsKeys = {
  ...base,
  settings: (scopeKey: QueryScope) => base.sub(scopeKey, "settings"),
};
