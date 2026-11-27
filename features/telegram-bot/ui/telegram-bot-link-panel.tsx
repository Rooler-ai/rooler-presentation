"use client";

import type { ReactNode } from "react";

import { useMe, useMyOrganizationsQuery, useUserSettingsQuery } from "@/entities/user";
import { cn } from "@/shared/lib/cn";
import { tenantSettingsPath } from "@/shared/lib/tenant-settings-path";
import { ScopedLink } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconArrowNarrowUpRight, IconInfoCircle } from "@/shared/ui/icons";

import { useTelegramBotLinkQuery } from "../hooks/use-telegram-bot-link-query";
import {
  atHandle,
  botOrganizationName,
  botUrl,
  isBotAvailable,
  isBotBlocked,
  nameOfUuid,
} from "../lib/bot-link";
import { BlockedBotNotice } from "./blocked-bot-notice";

const LINK_CLASS = "font-medium text-primary underline-offset-4 hover:underline";

/**
 * The bot's side of the link, for the `telegram-bot` connection page: which Telegram account,
 * which bot, and which organization (for someone in several) and company the bot answers
 * for (switched in the bot with /organization and /company, never here). Says so
 * when the bot can't reach the user — they blocked it, or their master switch is off. Renders
 * nothing until `/me` shows the bot running and the user linked.
 */
export function TelegramBotLinkPanel() {
  const meQuery = useTelegramBotLinkQuery();
  const { data: settings } = useUserSettingsQuery();
  const { companies } = useMe();
  const { data: organizations } = useMyOrganizationsQuery();
  const me = meQuery.data;

  // Holds the panel's place on the page it nearly always ends up on.
  if (meQuery.isLoading) return <Skeleton className="h-[206px] rounded-xl" />;
  if (!isBotAvailable(me) || !me.linked) return null;

  const organizationName = botOrganizationName(organizations, me.active_organization_uuid);
  // `companies` are this organization's: a bot answering for another one shows no company row.
  const companyName = nameOfUuid(companies, me.active_company_uuid);

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface">
      <h2 className="bg-surface-card px-4 py-2 text-base/[22px] font-semibold text-label">
        Rooler bot
      </h2>
      <div className="flex flex-col gap-3 p-4">
        <dl className="flex flex-col gap-2">
          <PanelRow label="Telegram account">
            {me.telegram_username ? atHandle(me.telegram_username) : "Linked (no username)"}
          </PanelRow>
          {me.bot_username ? (
            <PanelRow label="Bot">
              <span className="truncate">{atHandle(me.bot_username)}</span>
              <a
                href={botUrl(me.bot_username)}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(LINK_CLASS, "inline-flex shrink-0 items-center gap-1")}
              >
                Open in Telegram
                <IconArrowNarrowUpRight className="size-4" />
              </a>
            </PanelRow>
          ) : null}
          {organizationName ? (
            <PanelRow
              label="Organization the bot answers for"
              help="Switch it in the bot with /organization"
            >
              <span className="truncate">{organizationName}</span>
            </PanelRow>
          ) : null}
          {companyName ? (
            <PanelRow label="Company the bot shows" help="Switch it in the bot with /company">
              <span className="truncate">{companyName}</span>
            </PanelRow>
          ) : null}
        </dl>
        {isBotBlocked(me) && me.bot_username ? (
          <BlockedBotNotice botUsername={me.bot_username} />
        ) : null}
        {settings?.telegram_notifications === false ? (
          <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-secondary px-3 py-2.5">
            <IconInfoCircle className="mt-0.5 size-4 shrink-0 text-label-secondary" />
            <p className="text-sm/5 text-label">
              Telegram notifications are off for your account.{" "}
              <ScopedLink href={tenantSettingsPath("notifications")} className={LINK_CLASS}>
                Notification settings
              </ScopedLink>
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Label left, value right, on the same grid as the settings rows below it (Figma 4763:96458),
 * so the bot's facts line up with its toggles.
 */
function PanelRow({
  label,
  help,
  children,
}: {
  label: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-0.5">
      <dt
        className={cn(
          "flex min-w-0 flex-col sm:w-[410px] sm:shrink-0",
          !help && "sm:min-h-10 sm:justify-center",
        )}
      >
        <span className="text-sm/5 font-medium text-label">{label}</span>
        {help ? (
          <span className="text-sm/[18px] font-normal text-label-secondary sm:max-w-[260px]">
            {help}
          </span>
        ) : null}
      </dt>
      <dd className="flex min-w-0 items-center gap-3 text-sm/5 font-medium text-label sm:min-h-10 sm:w-[254px] sm:shrink-0">
        {children}
      </dd>
    </div>
  );
}
