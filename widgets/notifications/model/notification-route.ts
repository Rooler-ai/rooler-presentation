import { loadTaskPath } from "@/shared/lib";

/**
 * The Novu workflows that are about a load task (backend
 * `app/entities/services/load_task_notify.py`): a reminder coming due, and a
 * colleague sharing one.
 */
export const LOAD_TASK_WORKFLOWS: readonly string[] = ["load-task-reminder", "load-task-shared"];

/** The parts of a Novu notification a click route is read from. */
export interface RoutableNotification {
  workflow?: { identifier?: string } | null;
  data?: Record<string, unknown> | null;
  redirect?: { url?: string } | null;
}

const uuidOf = (value: unknown) => (typeof value === "string" && value ? value : null);

/**
 * Where clicking a notification should take the user — an app-relative path
 * the scoped router prefixes with the organization — or `null` to leave it to
 * Novu.
 *
 * The backend sends ids, not a URL ("the frontend owns its routes"), so a load
 * task notification is routed here from the `task_uuid` / `load_uuid` that the
 * workflow's in-app step passes through as `data`. A redirect URL set on the
 * step wins — Novu follows that one itself.
 */
export function notificationRoute(notification: RoutableNotification): string | null {
  if (notification.redirect?.url) return null;
  if (!LOAD_TASK_WORKFLOWS.includes(notification.workflow?.identifier ?? "")) return null;
  const loadUuid = uuidOf(notification.data?.load_uuid);
  const taskUuid = uuidOf(notification.data?.task_uuid);
  return loadUuid && taskUuid ? loadTaskPath(loadUuid, taskUuid) : null;
}
