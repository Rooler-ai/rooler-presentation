import type { OwnerActivityCategory } from "@/entities/event-log";

/**
 * The dispatcher Activity tab's entry kinds, read off the event log's
 * `action` — the backend's twelve on a member (BAC-517): `rating_set` /
 * `rating_cleared` and `phone_2_set` / `phone_2_cleared` (the dispatcher
 * PATCH), `tag_added` / `tag_removed`, `driver_assigned` / `driver_unassigned`
 * (a driver's current dispatcher), `team_joined` / `team_left`, `role_changed`
 * and `status_changed` (the member update and the WorkOS sync). The first
 * match wins, the last is the catch-all; the card's title is the backend's
 * sentence ("Rating set to 4 of 5", "Joined team “Night”").
 */
export type DispatcherActivityCategory =
  "rating" | "phone" | "tags" | "drivers" | "teams" | "membership" | "updates";

export const DISPATCHER_ACTIVITY_CATEGORIES: readonly OwnerActivityCategory<DispatcherActivityCategory>[] =
  [
    { key: "rating", label: "Rating", match: /rating/ },
    { key: "phone", label: "Phone", match: /phone/ },
    { key: "tags", label: "Tags", match: /tag/ },
    { key: "drivers", label: "Drivers", match: /driver/ },
    { key: "teams", label: "Teams", match: /team/ },
    { key: "membership", label: "Role and status", match: /role|status/ },
    { key: "updates", label: "Updates", match: null },
  ];
