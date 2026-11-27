"use client";

import type { ComponentProps } from "react";
import { Inbox, useCounts } from "@novu/react";
import * as themes from "@novu/react/themes";
import { useTheme } from "next-themes";
import { env } from "@/shared/config/env";
import { useMe } from "@/entities/user";

/** Aligns with `<Inbox appearance />` without leaking inferred Novu internal module paths from the hook. */
export type NotificationsInboxAppearance = NonNullable<ComponentProps<typeof Inbox>["appearance"]>;

export type UseNotificationsResult = {
  subscriberId: string | null;
  isReady: boolean;
  applicationIdentifier: string;
  appearance: NotificationsInboxAppearance | undefined;
};

export function useNotifications(): UseNotificationsResult {
  const { user } = useMe();
  const { theme, resolvedTheme } = useTheme();
  const isDark = theme === "dark" || resolvedTheme === "dark";
  const applicationIdentifier = env.novuApplicationIdentifier || "";

  const appearance = (isDark ? { baseTheme: [themes.dark] } : undefined) as
    | NotificationsInboxAppearance
    | undefined;

  return {
    subscriberId: user?.uuid ?? null,
    isReady: Boolean(user?.uuid),
    applicationIdentifier,
    appearance,
  };
}

/**
 * Novu `useCounts` — must run under `<Inbox>` (subscriber context).
 */
export function useNotificationUnreadCount() {
  const { counts } = useCounts({
    filters: [{ read: false }],
  });
  return counts?.[0]?.count ?? 0;
}
