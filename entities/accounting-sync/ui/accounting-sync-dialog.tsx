"use client";

import { useRef, useState } from "react";

import {
  getApiErrorMessage,
  isExpectedHttpError,
  isReported,
  logger,
  reportError,
} from "@/shared/lib";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/ui/components/empty";
import { Spinner } from "@/shared/ui/components/spinner";
import { FormModal } from "@/shared/ui/form-modal";
import { IconAlertTriangle } from "@/shared/ui/icons";
import { TruncatedText } from "@/shared/ui/truncated-text";

import { useAccountingSyncBusy } from "../hooks/use-accounting-sync-busy";
import { useAccountingSyncStart } from "../hooks/use-accounting-sync-start";
import { useAccountingSyncTargets } from "../hooks/use-accounting-sync-targets";
import {
  MAX_SYNC_DOCUMENTS,
  itemsServedBy,
  type AccountingSyncDialogRequest,
  type AccountingSyncItem,
  type AccountingSyncPlatform,
} from "../model/sync-run";

export interface AccountingSyncDialogProps {
  /** `null` = closed. A new object opens the dialog afresh. */
  request: AccountingSyncDialogRequest | null;
  onClose: () => void;
}

type Phase =
  | { name: "choose" }
  /** Reading the documents of the checked batches, then starting the sync. */
  | { name: "starting"; platform: AccountingSyncPlatform; gathering: boolean }
  /** The sync could not be started; `retry` when trying again may help. */
  | { name: "failed"; platform: AccountingSyncPlatform; message: string; retry: boolean }
  | { name: "nothing"; platform: AccountingSyncPlatform; gathered: number };

const CHOOSE: Phase = { name: "choose" };

const FOOTER_BUTTON_CLASS = "h-9 rounded-[10px]";

/**
 * A failure caught here never reaches the mutation cache, which is what
 * reports the ones the axios interceptor leaves unmarked (a 400, a non-HTTP
 * throw) — so it is reported here, once.
 */
const reportUnseenSyncError = (error: unknown): void => {
  if (isReported(error) || isExpectedHttpError(error)) return;
  reportError(error, { tags: { layer: "mutation", flow: "accounting-sync-start" } });
};

/** "Acme Logistics · Manual sync · 3 of 5 selected" — the line under a platform's name. */
const platformDetail = (
  platform: AccountingSyncPlatform,
  served: number | null,
  total: number | null,
): string => {
  const [first] = platform.companies;
  const parts = [
    platform.shared
      ? "Whole organization"
      : platform.companies.length === 1 && first
        ? first.name
        : `${platform.companies.length} companies`,
  ];
  if (platform.mode) parts.push(platform.mode === "automatic" ? "Automatic sync" : "Manual sync");
  if (served !== null && total !== null && served < total) {
    parts.push(
      total === 1
        ? "not this document's company"
        : served === 0
          ? "none of the selected"
          : `${served} of ${total} selected`,
    );
  }
  return parts.join(" · ");
};

/**
 * "Sync" from a document's page or a list's checked rows: the platforms the
 * documents can be sent to (the sync targets — the accounting connections of
 * the selected companies). Picking one starts the sync and closes the dialog —
 * from there it is a background task: the card in the bottom corner shows how
 * far it is, lets it be stopped and, once over, says what became of every
 * document (`AccountingSyncTaskSync`, `AccountingSyncTaskActions`), exactly as
 * an export goes on after its dialog.
 *
 * A platform takes the documents of the companies it serves; the rest are left
 * as they are and the result says how many.
 */
export function AccountingSyncDialog({ request, onClose }: AccountingSyncDialogProps) {
  // The request on screen — kept while the dialog closes, replaced when a new one opens.
  const [shown, setShown] = useState(request);
  const [phase, setPhase] = useState<Phase>(CHOOSE);
  if (request && request !== shown) {
    setShown(request);
    setPhase(CHOOSE);
  }
  // Bumped whenever the dialog is closed: what answers afterwards belongs to no screen.
  const session = useRef(0);

  const { platforms, isLoading, isError } = useAccountingSyncTargets();
  const starter = useAccountingSyncStart();
  // Another sync is on its way (its card shows it): one at a time.
  const busy = useAccountingSyncBusy();

  const knownItems = shown && Array.isArray(shown.items) ? shown.items : null;

  const close = () => {
    session.current += 1;
    onClose();
  };

  const start = async (platform: AccountingSyncPlatform) => {
    if (!shown) return;
    const startedIn = session.current;
    const stillOpen = () => session.current === startedIn;

    let items: AccountingSyncItem[];
    if (Array.isArray(shown.items)) {
      items = shown.items;
      setPhase({ name: "starting", platform, gathering: false });
    } else {
      setPhase({ name: "starting", platform, gathering: true });
      try {
        items = await shown.items();
      } catch (error) {
        reportUnseenSyncError(error);
        if (!stillOpen()) return;
        setPhase({
          name: "failed",
          platform,
          message: getApiErrorMessage(error, "Couldn't collect the documents."),
          retry: true,
        });
        return;
      }
      // Closed while the documents were being read: nothing was started.
      if (!stillOpen()) return;
    }

    const served = itemsServedBy(platform, items);
    if (served.length === 0) {
      setPhase({ name: "nothing", platform, gathered: items.length });
      return;
    }
    if (served.length > MAX_SYNC_DOCUMENTS) {
      setPhase({
        name: "failed",
        platform,
        message: `That is ${served.length.toLocaleString("en-US")} documents — at most ${MAX_SYNC_DOCUMENTS.toLocaleString("en-US")} can be synced at once. Select fewer rows.`,
        retry: false,
      });
      return;
    }

    setPhase({ name: "starting", platform, gathering: false });
    try {
      await starter.mutateAsync({
        request: shown,
        items: served,
        platform,
        leftOut: items.length - served.length,
      });
    } catch (error) {
      // The sync could not be started; the mutation cache has reported it.
      if (!stillOpen()) return;
      setPhase({
        name: "failed",
        platform,
        message: getApiErrorMessage(error, "The sync could not be started."),
        retry: true,
      });
      return;
    }

    // It runs at the backend now, and its card shows it — whether or not this
    // dialog was closed meanwhile.
    shown.onStarted?.();
    if (stillOpen()) close();
  };

  const body = () => {
    if (!shown) return null;

    switch (phase.name) {
      case "choose":
        return (
          <div className="flex flex-col gap-3">
            <p className="text-sm/5 text-label-secondary">
              Choose where to send {shown.subject}.
              {knownItems?.length === 1
                ? null
                : " Each document goes to the books of its own company."}
            </p>
            {isLoading ? (
              <div className="flex justify-center py-6">
                <Spinner className="size-5" />
              </div>
            ) : isError ? (
              <p className="py-4 text-center text-sm text-label-secondary">
                Couldn&apos;t load the accounting platforms. Close and try again.
              </p>
            ) : platforms.length === 0 ? (
              <Empty className="py-4">
                <EmptyHeader>
                  <EmptyTitle>No accounting platform connected</EmptyTitle>
                  <EmptyDescription>
                    Connect one for the selected companies, then sync from here.
                  </EmptyDescription>
                </EmptyHeader>
                <Button asChild variant="outline" className={FOOTER_BUTTON_CLASS}>
                  <ScopedLink href="/company-settings/integrations">Open Integrations</ScopedLink>
                </Button>
              </Empty>
            ) : (
              <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
                {platforms.map((platform) => {
                  const served = knownItems ? itemsServedBy(platform, knownItems).length : null;
                  return (
                    <li key={platform.key} className="flex items-center gap-3 p-3">
                      <div
                        aria-hidden
                        className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-secondary text-base font-medium text-label"
                      >
                        {platform.name.slice(0, 1)}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-sm font-medium text-label">
                          {platform.name}
                        </span>
                        <span className="truncate text-xs text-label-secondary">
                          {platformDetail(platform, served, knownItems?.length ?? null)}
                        </span>
                      </div>
                      <Button
                        type="button"
                        className={FOOTER_BUTTON_CLASS}
                        disabled={served === 0 || busy}
                        title={busy ? "Another sync is running" : undefined}
                        aria-label={`Sync to ${platform.name}`}
                        onClick={() => void start(platform).catch(logger.captureException)}
                      >
                        Sync
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );

      case "starting":
        return (
          <div className="flex items-center gap-3 py-2" role="status">
            <Spinner className="size-5 shrink-0" />
            <p className="text-sm/5 text-label">
              {phase.gathering
                ? `Collecting the documents of ${shown.subject}…`
                : `Starting the sync to ${phase.platform.name}…`}
            </p>
          </div>
        );

      case "failed":
        return (
          <p className="flex items-start gap-2 rounded-xl bg-accent-red/10 px-3 py-2 text-sm/5 text-label">
            <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-red" aria-hidden />
            <TruncatedText lines={3} className="break-words">
              {phase.message}
            </TruncatedText>
          </p>
        );

      case "nothing":
        return (
          <p className="text-sm/5 text-label">
            {phase.gathered === 0
              ? `There is nothing to sync in ${shown.subject}.`
              : `None of the selected documents belong to ${phase.platform.name}.`}
          </p>
        );
    }
  };

  const footer = () => {
    switch (phase.name) {
      case "choose":
        return (
          <Button type="button" variant="outline" className={FOOTER_BUTTON_CLASS} onClick={close}>
            Cancel
          </Button>
        );
      case "starting":
        // Reading the documents can be called off; a sync being started cannot.
        return phase.gathering ? (
          <Button type="button" variant="outline" className={FOOTER_BUTTON_CLASS} onClick={close}>
            Cancel
          </Button>
        ) : undefined;
      case "failed":
        return (
          <>
            <Button type="button" variant="outline" className={FOOTER_BUTTON_CLASS} onClick={close}>
              {phase.retry ? "Cancel" : "Close"}
            </Button>
            {phase.retry ? (
              <Button
                type="button"
                className={FOOTER_BUTTON_CLASS}
                onClick={() => void start(phase.platform).catch(logger.captureException)}
              >
                Try again
              </Button>
            ) : null}
          </>
        );
      case "nothing":
        return (
          <>
            {platforms.length > 1 ? (
              <Button
                type="button"
                variant="outline"
                className={FOOTER_BUTTON_CLASS}
                onClick={() => setPhase(CHOOSE)}
              >
                Back
              </Button>
            ) : null}
            <Button type="button" className={FOOTER_BUTTON_CLASS} onClick={close}>
              Done
            </Button>
          </>
        );
    }
  };

  return (
    <FormModal
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={shown ? `Sync ${shown.subject}` : "Sync"}
      keepOnOutsidePress
      footer={footer()}
    >
      {body()}
    </FormModal>
  );
}
