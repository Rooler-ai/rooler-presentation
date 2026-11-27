"use client";

import { useId } from "react";

import { useUpdateUserSettings, useUserSettingsQuery } from "@/entities/user";
import { tenantSettingsPath } from "@/shared/lib/tenant-settings-path";
import { ScopedLink, showApiErrorToast } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Switch } from "@/shared/ui/components/switch";
import { SettingRow } from "@/shared/ui/settings-page";

import { useTelegramBotLinkQuery } from "../hooks/use-telegram-bot-link-query";
import { isBotAvailable } from "../lib/bot-link";

/**
 * The master switch for the Rooler bot — `telegram_notifications` on the user's own settings.
 * Off, the bot sends nothing whatever the per-kind toggles on the connection say. Hidden where
 * the bot doesn't run. Optimistic: while the PATCH runs the switch shows what was asked for,
 * and a failure drops it back to the saved value. The value only ever comes from the loaded
 * row — until it loads there is no switch, so the default is never shown as the saved one.
 * A `SettingRow`: render it inside a `SettingsSection` (Account settings › Notifications).
 */
export function TelegramNotificationsSetting() {
  const id = useId();
  const { data: me } = useTelegramBotLinkQuery();
  const settingsQuery = useUserSettingsQuery();
  const update = useUpdateUserSettings();

  if (!isBotAvailable(me)) return null;

  const settings = settingsQuery.data;
  const loadFailed = !settings && settingsQuery.isError;
  // Unset on a loaded row reads as on — the backend's default.
  const saved = settings?.telegram_notifications ?? true;
  const checked = update.isPending ? (update.variables?.telegram_notifications ?? saved) : saved;

  const onCheckedChange = (next: boolean) =>
    update.mutate(
      { telegram_notifications: next },
      {
        onError: (error) => showApiErrorToast(error, "Couldn't update Telegram notifications."),
      },
    );

  return (
    <SettingRow
      label="Telegram notifications"
      htmlFor={`${id}-telegram`}
      description={
        <span id={`${id}-telegram-description`}>
          Loads, requests, PTI and document alerts from the Rooler bot. When off, the bot sends you
          nothing.
          {loadFailed ? (
            <>
              {" "}
              Couldn&apos;t load this setting.{" "}
              <button
                type="button"
                onClick={() => void settingsQuery.refetch()}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Retry
              </button>
            </>
          ) : null}
          {me.linked ? null : (
            <>
              {" "}
              Connect the Rooler bot in{" "}
              <ScopedLink
                href={tenantSettingsPath("integrations")}
                className="font-medium text-link underline-offset-4 hover:underline"
              >
                Integrations
              </ScopedLink>{" "}
              to receive them.
            </>
          )}
        </span>
      }
      control={
        settings ? (
          <Switch
            id={`${id}-telegram`}
            size="lg"
            checked={checked}
            onCheckedChange={onCheckedChange}
            disabled={update.isPending}
            aria-describedby={`${id}-telegram-description`}
          />
        ) : loadFailed ? null : (
          <Skeleton aria-hidden="true" className="h-7.5 w-12 shrink-0 rounded-full" />
        )
      }
    />
  );
}
