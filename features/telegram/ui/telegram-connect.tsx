"use client";

import React from "react";
import Image from "next/image";
import { Button } from "@/shared/ui/components/button";
import { Settings, ArrowUpRight } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { ScopedLink } from "@/shared/ui";
import { DOCS_TELEGRAM_INTEGRATION_URL } from "@/shared/config/external-links";
import { tenantSettingsPath } from "@/shared/lib/tenant-settings-path";

/**
 * Empty state component shown when no Telegram sessions exist.
 * Prompts users to connect their Telegram account via integrations settings.
 */
export default function TelegramConnect() {
  const integrationsHref = tenantSettingsPath("integrations");

  return (
    <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-6">
      <Image
        src="/svg/telegram.svg"
        alt="Telegram"
        width={120}
        height={120}
        className="object-contain dark:invert dark:brightness-0 dark:filter"
      />
      <div className="space-y-2">
        <h3 className="text-xl font-semibold">Connect Telegram</h3>
        <p className="text-sm text-muted-foreground max-w-md">
          To use Telegram messaging, you need to connect your Telegram account first.
        </p>
      </div>

      <TooltipProvider delayDuration={0}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button asChild className="gap-2">
              <ScopedLink href={integrationsHref}>
                <Settings className="h-4 w-4" />
                Go to Integrations
              </ScopedLink>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>Connect your Telegram in settings</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <div className="pt-4 text-xs text-muted-foreground">
        <a
          href={DOCS_TELEGRAM_INTEGRATION_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
        >
          Learn more about Telegram integration
          <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
