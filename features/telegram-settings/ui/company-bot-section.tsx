"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";

import {
  botHandle,
  findCompanyBot,
  useConnectCustomBotMutation,
  useCustomBotsQuery,
  useDisconnectCustomBotMutation,
} from "@/entities/telegram-bot";
import type { CustomBotRead } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { telegramCustomBotFormSchema, type TelegramCustomBotFormValues } from "@/shared/schemas";
import { ConfirmDialog, showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { botStatusView } from "../lib/telegram-settings";

/**
 * "Company bot": the company's own BotFather bot (`kind: "company"`), so Rooler
 * writes to everyone in the company through it instead of the Rooler bot.
 * Rendered only with `ai_agent:manage` (the backend's rule for company bots).
 */
export function CompanyBotSection() {
  const bots = useCustomBotsQuery();
  const bot = findCompanyBot(bots.data);

  return (
    <SettingsSection
      id="telegram-company-bot"
      title="Company bot"
      description="Use your own bot made in BotFather instead of the Rooler bot. People press Start in it once; anyone already linked to the Rooler bot needs nothing else."
    >
      {bots.isPending ? (
        <div className="px-3 py-2.5">
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      ) : bots.isError ? (
        <div className="px-3 py-2.5">
          <CompactErrorFallback
            message="Couldn't load the company bot."
            onRetry={() => void bots.refetch()}
          />
        </div>
      ) : bot ? (
        <ConnectedBotRow bot={bot} />
      ) : (
        <ConnectBotForm />
      )}
    </SettingsSection>
  );
}

function ConnectedBotRow({ bot }: { bot: CustomBotRead }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const disconnect = useDisconnectCustomBotMutation();
  const status = botStatusView(bot);

  return (
    <SettingRow
      label={
        <a href={bot.start_url} target="_blank" rel="noreferrer" className="hover:underline">
          {bot.name ? `${bot.name} · ${botHandle(bot.username)}` : botHandle(bot.username)}
        </a>
      }
      badge={
        <span
          className={cn(
            "rounded-md bg-surface-secondary px-1.5 py-0.5 text-xs font-medium",
            status.tone === "ok" ? "text-accent-green" : "text-accent-red",
          )}
        >
          {status.label}
        </span>
      }
      description={`Connected ${formatDate(bot.connected_at)}`}
      error={
        status.tone === "error"
          ? (bot.last_error ?? "Telegram stopped accepting the token.") +
            " Disconnect it, then connect it again with a new token."
          : undefined
      }
      control={
        bot.can_disconnect ? (
          <>
            <Button
              type="button"
              variant="outline"
              className="h-8 px-3"
              onClick={() => setConfirmOpen(true)}
            >
              Disconnect
            </Button>
            <ConfirmDialog
              open={confirmOpen}
              onOpenChange={setConfirmOpen}
              title={`Disconnect ${botHandle(bot.username)}?`}
              description="Rooler stops using this bot and removes its webhook. Messages go through the Rooler bot again. The bot itself stays in BotFather."
              confirmLabel="Disconnect"
              pendingLabel="Disconnecting…"
              isPending={disconnect.isPending}
              onConfirm={() =>
                disconnect.mutate(bot.uuid, { onSuccess: () => setConfirmOpen(false) })
              }
            />
          </>
        ) : null
      }
    />
  );
}

function ConnectBotForm() {
  const connect = useConnectCustomBotMutation();
  const form = useForm<TelegramCustomBotFormValues>({
    resolver: zodResolver(
      telegramCustomBotFormSchema,
    ) as unknown as Resolver<TelegramCustomBotFormValues>,
    defaultValues: { token: "" },
  });

  const onSubmit = form.handleSubmit(async ({ token }) => {
    try {
      await connect.mutateAsync({ token, kind: "company" });
      form.reset({ token: "" });
    } catch (error) {
      // 422: Telegram refused the token; 409: already connected / the Rooler bot / at the limit.
      const status = httpStatusOf(error);
      if (status === 422 || status === 409) {
        form.setError("token", {
          type: "server",
          message: getApiErrorMessage(error, "Telegram didn't accept this token."),
        });
        return;
      }
      showApiErrorToast(error, "Couldn't connect the bot.");
    }
  });

  return (
    <div className="flex flex-col gap-3 px-3 py-2.5">
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-label-secondary">
        <li>
          In Telegram, open{" "}
          <a
            href="https://t.me/BotFather"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-label hover:underline"
          >
            @BotFather
          </a>{" "}
          and send /newbot (or pick a bot you made).
        </li>
        <li>Copy the token it gives you and paste it here. Rooler keeps it encrypted.</li>
      </ol>
      <Form {...form}>
        <form onSubmit={onSubmit} noValidate className="flex flex-wrap items-start gap-2">
          <FormField
            control={form.control}
            name="token"
            render={({ field }) => (
              <FormItem className="min-w-0 flex-1 basis-72">
                <FormLabel className="sr-only">Bot token</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="123456789:AA…"
                    disabled={connect.isPending}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" className="h-9 rounded-[10px] px-4" disabled={connect.isPending}>
            {connect.isPending ? "Connecting…" : "Connect bot"}
          </Button>
        </form>
      </Form>
    </div>
  );
}
