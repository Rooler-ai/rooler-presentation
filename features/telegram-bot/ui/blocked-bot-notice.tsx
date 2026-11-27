import { IconAlertTriangle } from "@/shared/ui/icons";

import { atHandle, botUrl } from "../lib/bot-link";

/**
 * The user blocked the bot in Telegram (`status: "disconnected"`). Nothing to do here — the
 * link holds, and writing to the bot reconnects it — so this only says how.
 */
export function BlockedBotNotice({ botUsername }: { botUsername: string }) {
  const bot = atHandle(botUsername);
  return (
    <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-secondary px-3 py-2.5">
      <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-orange" />
      <p className="text-sm/5 text-label">
        You blocked {bot} in Telegram. Open the bot and unblock it — writing to it reconnects you on
        its own.{" "}
        <a
          href={botUrl(botUsername)}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium whitespace-nowrap text-primary underline-offset-4 hover:underline"
        >
          Open {bot}
        </a>
      </p>
    </div>
  );
}
