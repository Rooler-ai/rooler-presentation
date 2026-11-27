// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Administration › Safety › Training (safety handoff 15 "Settings"): the
 * lesson catalog and the training rules, under the Safety root so a loose
 * `safetyKeys.all` invalidation (realtime `training.*`) refreshes them too.
 */
export const trainingSettingsKeys = {
  all: (scopeKey: QueryScope) => [...safetyKeys.all(scopeKey), "training-settings"] as const,
  lessons: (scopeKey: QueryScope) => [...trainingSettingsKeys.all(scopeKey), "lessons"] as const,
  lessonList: (scopeKey: QueryScope, active: boolean | null) =>
    [...trainingSettingsKeys.lessons(scopeKey), "list", { active }] as const,
  lesson: (scopeKey: QueryScope, lessonUuid: string) =>
    [...trainingSettingsKeys.lessons(scopeKey), "detail", lessonUuid] as const,
  rules: (scopeKey: QueryScope) => [...trainingSettingsKeys.all(scopeKey), "rules"] as const,
};
