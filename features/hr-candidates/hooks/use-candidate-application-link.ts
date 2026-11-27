"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringApplicationCopyApplicationLink,
  hrHiringApplicationSendApplicationLink,
} from "@/shared/api/generated/hr-hiring-application/hr-hiring-application";
import type { LinkChannel } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { showApiErrorToast, showErrorToast, showSuccessToast, showWarningToast } from "@/shared/ui";

import { hrCandidatesKeys } from "../api/query-keys";
import { describeLinkDeliveries } from "../lib/application-link";

/** A `ClipboardItem` that takes a promise keeps the click's activation while the POST runs (Safari). */
const canWritePendingClipboard = () =>
  typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";

/**
 * The application link (docs/guides/hr/04-application.md): "Send application
 * link" (`POST …/application/send` on the channels ticked — at least one; a
 * channel the driver can't take comes back `skipped` with the reason, which the
 * toast reads out)
 * and "Copy link" (`POST …/application/link`, a fresh link sent nowhere). Both
 * make a new link, so the driver's previous one stops working. Each refreshes
 * the application read (the link's sent date) and the case (the step).
 */
export function useCandidateApplicationLink(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.application(scopeKey, candidateUuid),
      }),
      queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
      }),
    ]);

  const send = useMutation({
    mutationFn: (channels: LinkChannel[]) =>
      hrHiringApplicationSendApplicationLink(candidateUuid, { channels }),
    onSuccess: (link) => {
      const { tone, message } = describeLinkDeliveries(link);
      if (tone === "success") showSuccessToast(message);
      else showWarningToast(message);
      return refresh();
    },
    onError: (error) => showApiErrorToast(error, "Could not send the application link"),
  });

  const copy = useMutation({
    mutationFn: () => hrHiringApplicationCopyApplicationLink(candidateUuid),
    onSuccess: refresh,
    onError: (error) => showApiErrorToast(error, "Could not create an application link"),
  });

  const copyLink = async () => {
    const link = copy.mutateAsync();
    try {
      if (canWritePendingClipboard()) {
        const text = link.then((l) => new Blob([l.url], { type: "text/plain" }));
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
      } else {
        await navigator.clipboard.writeText((await link).url);
      }
      showSuccessToast("Application link copied — the previous link no longer works");
    } catch (error) {
      // A refused POST has had its toast from `onError`; only the clipboard is left to report.
      const linkFailed = await link.then(
        () => false,
        () => true,
      );
      if (linkFailed) return;
      logger.captureException(error, { source: "copyApplicationLink" });
      showErrorToast("Could not copy to clipboard");
    }
  };

  return {
    sendLink: (channels: LinkChannel[]) => send.mutate(channels),
    isSending: send.isPending,
    copyLink,
    isCopying: copy.isPending,
  };
}
