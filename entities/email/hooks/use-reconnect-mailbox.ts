"use client";

import { useEffect, useState } from "react";

import { logger } from "@/shared/lib";
import { tenantSettingsPath } from "@/shared/lib/tenant-settings-path";
import { useOrgOptional } from "@/shared/tenancy";
import { showApiErrorToast, showErrorToast } from "@/shared/ui/toast-helpers";
import { useScopedRouter } from "@/shared/ui/use-scoped-router";

import { emailOAuthProviderOf, startEmailOAuth } from "../lib/email-oauth";

/**
 * Re-authorise a mailbox that went stale, in place: the grant is refreshed on
 * the same row, so its uuid and the threads keyed on it keep working.
 *
 * The browser comes back to the personal integrations page, which is where the
 * OAuth result is read and toasted. The backend 400s for a mailbox that is
 * already active, so offer this only where `isGrantStale` holds.
 */
export function useReconnectMailbox() {
  const org = useOrgOptional();
  // The return URL is built at click time, so it carries the selection the
  // user left from; without an organization in the URL there is no page to
  // come back to and the backend's default applies.
  const router = useScopedRouter();
  // Stays set until the page unloads — `location.assign` returns before the
  // browser leaves. Only a failure clears it.
  const [pendingUuid, setPendingUuid] = useState<string | null>(null);

  // Back from the consent page may restore this page from the bfcache, with
  // the spinner still up — nothing is pending any more.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setPendingUuid(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const reconnect = async (mailbox: { uuid: string; provider: string }): Promise<void> => {
    const provider = emailOAuthProviderOf(mailbox.provider);
    if (!provider) {
      showErrorToast("This mailbox can't be reconnected from here.");
      return;
    }
    setPendingUuid(mailbox.uuid);
    try {
      await startEmailOAuth({
        provider,
        connectionUuid: mailbox.uuid,
        redirectUrl: org
          ? new URL(router.href(tenantSettingsPath("integrations")), window.location.origin).href
          : undefined,
      });
    } catch (error) {
      setPendingUuid(null);
      logger.captureException(error, { source: "email/reconnect-mailbox" });
      showApiErrorToast(error, "Could not open the sign-in page");
    }
  };

  return { reconnect, pendingUuid };
}
