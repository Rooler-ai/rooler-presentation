import type { QueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * The Safety › Inspections board's queries and the tab badges. Every
 * inspection write refetches them too: realtime is off, and the Safety layout
 * (with its badge summary) stays mounted between the board, `/new` and the
 * detail page.
 */
export const invalidateSafetyInspections = (queryClient: QueryClient, scopeKey: QueryScope) => {
  void queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "inspections") });
  void queryClient.invalidateQueries({ queryKey: safetyKeys.summary(scopeKey) });
};
