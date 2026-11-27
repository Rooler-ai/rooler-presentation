"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import {
  downloadEsignSignedCopies,
  esignKeys,
  fetchEsignSigningLink,
  openEsignCountersignLink,
  remindEsignPackage,
  resendEsignPackage,
  syncEsignPackage,
  voidEsignPackage,
  type EsignActionRoute,
} from "@/entities/esign";
import type { EsignBoardPackageRead } from "@/shared/api/generated/models";
import { getApiErrorMessage, logger } from "@/shared/lib";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";

import { reminderToastText, signedZipName } from "../lib/package-row";
import { useScopeKey } from "@/shared/tenancy";

/** A `ClipboardItem` that takes a promise keeps the click's activation while the GET runs (Safari). */
const canWritePendingClipboard = () =>
  typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";

/** Hiring's once-a-day reminder answers 429 "Reminded today…": the driver was reminded — not a failure. */
const isRemindedToday = (error: unknown) => isAxiosError(error) && error.response?.status === 429;

/**
 * The package actions of one board row, each on the route
 * `resolveEsignActions` picked. Every write refetches the whole e-sign
 * section (`esignKeys.all`) — the list, the stats and the pills move together.
 * `busy` covers every action of the row, so one runs at a time.
 */
export function useEsignPackageActions(row: EsignBoardPackageRead) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const [linkBusy, setLinkBusy] = useState(false);
  const name = row.owner_label || row.title || "the driver";

  // The row's company pins every one-package call under several selected companies.
  const companyUuid = row.company?.uuid ?? null;
  const refresh = () => queryClient.invalidateQueries({ queryKey: esignKeys.all(scopeKey) });

  const remind = useMutation({
    mutationFn: async (route: EsignActionRoute) => {
      try {
        return { ...(await remindEsignPackage(route, row.uuid, companyUuid)), remindedToday: null };
      } catch (error) {
        if (!isRemindedToday(error)) throw error;
        return { delivery: [], remindedToday: getApiErrorMessage(error, "Reminded today.") };
      }
    },
    onSuccess: ({ delivery, remindedToday }) => {
      showSuccessToast(remindedToday ?? reminderToastText(name, delivery));
      return refresh();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't send the reminder."),
  });

  const resendToEmail = useMutation({
    mutationFn: (email: string) => resendEsignPackage(row.uuid, { email }, companyUuid),
    onSuccess: (_, email) => {
      showSuccessToast(`Sent to ${email}. The link to the old email no longer works.`);
      return refresh();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't resend the package."),
  });

  const fixAndResend = useMutation({
    mutationFn: () => resendEsignPackage(row.uuid, { after_decline: true }, companyUuid),
    onSuccess: () => {
      showSuccessToast(`Sent a new package to ${name}. The declined one stays in Activity.`);
      return refresh();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't resend the package."),
  });

  const sync = useMutation({
    mutationFn: () => syncEsignPackage(row.uuid, companyUuid),
    onSuccess: () => {
      showSuccessToast("Read back from Documenso.");
      return refresh();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't sync with Documenso."),
  });

  const voidPackage = useMutation({
    mutationFn: (route: EsignActionRoute) => voidEsignPackage(route, row.uuid, null, companyUuid),
    onSuccess: () => {
      showSuccessToast(`Package for ${name} voided.`);
      return refresh();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't void the package."),
  });

  const download = useMutation({
    mutationFn: () => downloadEsignSignedCopies(row.uuid, signedZipName(row), companyUuid),
    onError: (error) => showApiErrorToast(error, "Couldn't download the signed copies."),
  });

  /** "Countersign the lease" — straight from the click, so the new tab isn't blocked as a popup. */
  const countersign = async () => {
    setLinkBusy(true);
    try {
      await openEsignCountersignLink(row.uuid, companyUuid);
      void refresh();
    } catch (error) {
      logger.captureException(error, { source: "esign-packages/countersign" });
      showApiErrorToast(error, "Couldn't open the countersigning page.");
    } finally {
      setLinkBusy(false);
    }
  };

  /** "Copy signing link" — the clipboard write starts in the click, the GET resolves into it. */
  const copySigningLink = async () => {
    setLinkBusy(true);
    const link = fetchEsignSigningLink(row.uuid, companyUuid);
    try {
      if (canWritePendingClipboard()) {
        const text = link.then((url) => new Blob([url], { type: "text/plain" }));
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
      } else {
        await navigator.clipboard.writeText(await link);
      }
      showSuccessToast(`Signing link for ${name} copied.`);
    } catch (error) {
      const linkError = await link.then(
        () => null,
        (e: unknown) => e ?? new Error("signing link"),
      );
      if (linkError) {
        showApiErrorToast(linkError, "Couldn't get the signing link.");
      } else {
        logger.captureException(error, { source: "esign-packages/copy-signing-link" });
        showErrorToast("Could not copy to clipboard");
      }
    } finally {
      setLinkBusy(false);
    }
  };

  const busy =
    linkBusy ||
    remind.isPending ||
    resendToEmail.isPending ||
    fixAndResend.isPending ||
    sync.isPending ||
    voidPackage.isPending ||
    download.isPending;

  return {
    remind,
    resendToEmail,
    fixAndResend,
    sync,
    voidPackage,
    download,
    countersign,
    copySigningLink,
    busy,
  };
}
