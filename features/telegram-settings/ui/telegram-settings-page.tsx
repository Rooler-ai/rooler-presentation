"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary } from "@/shared/ui";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { CompanyBotSection } from "./company-bot-section";
import { TelegramGroupsSection } from "./telegram-groups-section";

/**
 * Administration › General › Telegram (docs/guides/integrations.md "Rooler
 * bot"): the company's own BotFather bot (only with `ai_agent:manage` — the
 * backend's rule for company bots — plus `personal_integration:read`, which
 * `GET /telegram-bot/custom-bots` needs) and the
 * connected Telegram groups with what each receives. Every action saves at
 * once, so there is no Save bar. Route guard: `integration:read`.
 */
export function TelegramSettingsPage() {
  const canManageBot = useCan(PERMISSIONS.AI_AGENT_MANAGE);
  const canListBots = useCan(PERMISSIONS.PERSONAL_INTEGRATION_READ);
  // Without the list permission the bots query never runs — the section would sit on its skeleton.
  const canManageCompanyBot = canManageBot && canListBots;
  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-4">
      <SettingsPageHeader
        title="Telegram"
        description="Connect the company's Telegram bot and choose the groups it posts to."
      />
      {canManageCompanyBot ? (
        <ReportingBoundary name="telegram-company-bot" variant="compact">
          <CompanyBotSection />
        </ReportingBoundary>
      ) : null}
      <ReportingBoundary name="telegram-groups" variant="compact">
        <TelegramGroupsSection />
      </ReportingBoundary>
    </div>
  );
}
