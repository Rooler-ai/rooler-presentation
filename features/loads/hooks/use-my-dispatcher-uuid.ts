"use client";

import { useMe } from "@/entities/user";

/**
 * Sentinel while the viewer is unknown (the auth-me context still resolving).
 * Pinning the My-loads tab to it yields an empty list, which is the correct
 * answer for that frame; leaving the filter off would silently show EVERY load
 * instead.
 */
export const NO_DISPATCHER_UUID = "00000000-0000-0000-0000-000000000000";

/**
 * The viewer's dispatcher uuid, for the My-loads tab (QF-8). A dispatcher IS
 * an organization member, so `dispatcher.uuid` on a load is the user uuid —
 * the lookup is the auth-me context, no request. Org-wide by nature: the
 * loads list itself is what the `?company=` selection scopes. A viewer whose
 * role no longer dispatches still sees the loads assigned to them.
 */
export function useMyDispatcherUuid(): string {
  const { user } = useMe();
  return user?.uuid ?? NO_DISPATCHER_UUID;
}
