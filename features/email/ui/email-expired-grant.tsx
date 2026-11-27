"use client";

import * as React from "react";
import { Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { useScopedRouter } from "@/shared/ui";
import { emailOAuthProviderOf, useReconnectMailbox } from "@/entities/email";
import { tenantSettingsPath } from "@/shared/lib/tenant-settings-path";
import Image from "next/image";
import { capitalize } from "@/shared/lib/format";

interface EmailExpiredGrantProps {
  /** The stale mailbox. With it the button re-authorises in place. */
  grantUuid?: string;
  authenticatedEmail?: string;
  provider?: string;
  onClose: () => void;
}

export function EmailExpiredGrant({
  grantUuid,
  authenticatedEmail,
  provider,
  onClose,
}: EmailExpiredGrantProps) {
  const router = useScopedRouter();
  const { reconnect, pendingUuid } = useReconnectMailbox();
  const canReconnectInPlace = Boolean(grantUuid && emailOAuthProviderOf(provider));
  const isRedirecting = Boolean(grantUuid) && pendingUuid === grantUuid;

  const handleReauthenticate = () => {
    if (grantUuid && provider && canReconnectInPlace) {
      void reconnect({ uuid: grantUuid, provider });
      return;
    }
    onClose();
    router.push(tenantSettingsPath("integrations"));
  };

  const getProviderName = (prov?: string) => {
    if (!prov) return "Email";
    switch (prov) {
      case "google":
        return "Gmail";
      case "microsoft":
        return "Outlook";
      default:
        return capitalize(prov);
    }
  };

  return (
    <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-6">
      <div className="relative">
        <Image
          src="/svg/mail.svg"
          alt="Mail"
          width={120}
          height={120}
          className="object-contain dark:invert dark:brightness-0 dark:filter opacity-50"
        />
        <div className="absolute -top-2 -right-2 h-10 w-10 rounded-full bg-amber-500 flex items-center justify-center">
          <TriangleAlert className="h-6 w-6 text-white" />
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-xl font-semibold text-amber-600">Email Account Expired</h3>
        <p className="text-sm text-muted-foreground max-w-md">
          Your {getProviderName(provider)} account
          {authenticatedEmail && <span className="font-medium"> ({authenticatedEmail}) </span>}
          has expired and needs to be reconnected.
        </p>
        <p className="text-xs text-muted-foreground max-w-md">
          This usually happens when you change your password or revoke access. Reconnecting keeps
          your threads and linked loads.
        </p>
      </div>

      <div className="flex gap-3">
        <Button variant="outline" onClick={onClose} disabled={isRedirecting}>
          Close
        </Button>
        <Button onClick={handleReauthenticate} disabled={isRedirecting} className="gap-2">
          {isRedirecting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <TriangleAlert className="h-4 w-4" />
          )}
          Reauthenticate Account
        </Button>
      </div>
    </div>
  );
}
