import type { QueryScope } from "@/shared/api/create-query-keys";

/** Calendar events and their notes, scoped like every list: the events span the selection. */
export const calendarKeys = {
  all: (scopeKey: QueryScope) => ["calendar", scopeKey ?? "none"] as const,
  events: (scopeKey: QueryScope) => [...calendarKeys.all(scopeKey), "events"] as const,
  notes: (scopeKey: QueryScope, eventId: string) =>
    [...calendarKeys.all(scopeKey), "notes", eventId] as const,
};
