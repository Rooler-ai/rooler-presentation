import type { GroupConnectPurpose } from "@/entities/telegram-bot";
import type { CustomBotRead, GroupRead } from "@/shared/api/generated/models";

/**
 * What "Connect a group" may offer: a regular group needs `integration:create`;
 * a safety-events group also needs `safety_event:read` (the endpoint's checks).
 */
export const connectPurposesFor = ({
  canCreate,
  canReadSafetyEvents,
}: {
  canCreate: boolean;
  canReadSafetyEvents: boolean;
}): GroupConnectPurpose[] => {
  if (!canCreate) return [];
  return canReadSafetyEvents ? [null, "safety_events"] : [null];
};

/** Connected groups first, then the ones the bot was removed from; newest first within each. */
export const sortGroups = (groups: readonly GroupRead[]): GroupRead[] =>
  [...groups].sort((a, b) => {
    const left = Number(a.status !== "active") - Number(b.status !== "active");
    return left !== 0 ? left : b.connected_at.localeCompare(a.connected_at);
  });

export type BotStatusView = { label: string; tone: "ok" | "error" };

/** `CustomBotRead.status` → the chip: `active`, or `error` (Telegram refused the token). */
export const botStatusView = (bot: Pick<CustomBotRead, "status">): BotStatusView =>
  bot.status === "active"
    ? { label: "Connected", tone: "ok" }
    : { label: bot.status === "error" ? "Token refused" : bot.status, tone: "error" };
