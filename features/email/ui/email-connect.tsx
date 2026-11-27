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
import { DOCS_EMAIL_INTEGRATION_URL } from "@/shared/config/external-links";
import { tenantSettingsPath } from "@/shared/lib/tenant-settings-path";

/**
 * Empty state component shown when no email grants exist.
 * Prompts users to connect their email account via integrations settings.
 */
interface EmailConnectProps {
  /** Tighter layout for dialogs / side panels */
  compact?: boolean;
}

export default function EmailConnect({ compact }: EmailConnectProps) {
  const integrationsHref = tenantSettingsPath("integrations");

  return (
    <div
      className={
        compact
          ? "flex h-full flex-col items-center justify-center space-y-4 p-4 text-center"
          : "flex h-full flex-col items-center justify-center space-y-6 p-8 text-center"
      }
    >
      <Image
        src="/svg/mail.svg"
        alt="Email"
        width={compact ? 72 : 120}
        height={compact ? 72 : 120}
        className="object-contain dark:invert dark:brightness-0 dark:filter"
      />
      <div className="space-y-2">
        <h3 className={compact ? "text-base font-semibold" : "text-xl font-semibold"}>
          Connect Your Email
        </h3>
        <p
          className={
            compact
              ? "max-w-xs text-xs text-muted-foreground"
              : "max-w-md text-sm text-muted-foreground"
          }
        >
          To use email messaging, you need to connect your email account first.
        </p>
      </div>

      <TooltipProvider delayDuration={0}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button asChild className="gap-2" size={compact ? "sm" : "default"}>
              <ScopedLink href={integrationsHref}>
                <Settings className="h-4 w-4" />
                Go to Integrations
              </ScopedLink>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>Connect your email in settings</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      {!compact ? (
        <div className="pt-4 text-xs text-muted-foreground">
          <a
            href={DOCS_EMAIL_INTEGRATION_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
          >
            Learn more about email integration
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      ) : null}
    </div>
  );
}
