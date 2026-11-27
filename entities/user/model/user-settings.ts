"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  userSettingsGetUserSettings,
  userSettingsUpdateUserSettings,
} from "@/shared/api/generated/user-settings/user-settings";
import type { UserSettingsRead, UserSettingsUpdate } from "@/shared/api/generated/models";
import { queryClient } from "@/shared/api/query-client";

/**
 * The signed-in user's own settings — `/core/user-settings`.
 *
 * Timezone, the notification switches, the work schedule and whether they
 * accepted the Telegram integration terms. One row, read and PATCHed as a
 * unit, so it is one cache entry; the PATCH answers with the updated row, so a
 * writer puts the server's copy back instead of guessing at it.
 *
 * Per user, not per tenant: a tenant switch leaves it alone, and
 * `queryClient.clear()` on logout is what drops it.
 */
export const USER_SETTINGS_QUERY_KEY = ["user", "settings"] as const;

export const userSettingsQueryOptions = () => ({
  queryKey: USER_SETTINGS_QUERY_KEY,
  queryFn: () => userSettingsGetUserSettings(),
  /**
   * Kept for the whole session. A reader that treats a missing entry as a
   * default — the Telegram consent gate reads `undefined` as "not accepted" —
   * would act on the default if this were evicted between two screens.
   */
  gcTime: Infinity,
});

/** The settings row. Every consumer shares this one request. */
export function useUserSettingsQuery(enabled = true) {
  return useQuery({ ...userSettingsQueryOptions(), enabled });
}

/** Imperative read for code outside React — resolves what the hook shows. */
export const fetchUserSettings = (): Promise<UserSettingsRead> =>
  queryClient.fetchQuery(userSettingsQueryOptions());

/** Whatever is cached already, without asking for it. */
export const readUserSettings = (): UserSettingsRead | undefined =>
  queryClient.getQueryData<UserSettingsRead>(USER_SETTINGS_QUERY_KEY);

/**
 * Change some of the settings. The response carries the whole updated row, so
 * the cache takes that rather than the fields that were sent.
 */
export function useUpdateUserSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (update: UserSettingsUpdate) => userSettingsUpdateUserSettings(update),
    onSuccess: (response) => qc.setQueryData(USER_SETTINGS_QUERY_KEY, response.settings),
  });
}
