import { useTableViewFlag } from "@/shared/ui/table-view-toggle";

/**
 * Persisted "Calendar" view toggle for any board — the `calendar` case of
 * {@link useTableViewFlag}, kept as a named hook because two boards already
 * call it. New alternate views should use `useTableViewFlag` directly.
 */
export function useCalendarView(viewKey: string) {
  return useTableViewFlag(viewKey, "calendar");
}
