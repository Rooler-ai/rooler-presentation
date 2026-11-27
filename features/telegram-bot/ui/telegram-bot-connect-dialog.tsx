"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useKnownAccessibleCompanies, useSingleCompanyId } from "@/shared/tenancy";
import { Loader2 } from "lucide-react";

import type { BotLinkRead, LinkTokenRead } from "@/shared/api/generated/models";
import { copyToClipboardWithToast, FormModal, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  IconAlertTriangle,
  IconArrowNarrowUpRight,
  IconCheckCircle,
  IconCopy06,
} from "@/shared/ui/icons";

import { useCreateTelegramBotLinkMutation } from "../hooks/use-create-telegram-bot-link-mutation";
import { useTelegramBotLinkQuery } from "../hooks/use-telegram-bot-link-query";
import {
  atHandle,
  botUrl,
  isBotAvailable,
  isBotBlocked,
  linkCompanyNote,
  linkDetected,
  nameOfUuid,
} from "../lib/bot-link";
import {
  connectStep,
  linkErrorMessage,
  linkExpiresAt,
  msUntilExpiry,
  type LinkTokenState,
} from "../lib/link-attempt";
import { LINK_POLL_INTERVAL_MS } from "../model";
import { BlockedBotNotice } from "./blocked-bot-notice";

const BUTTON_CLASS = "h-9 rounded-[10px]";

interface TelegramBotConnectDialogProps {
  open: boolean;
  /** Closing is the one refresh point: the dialog also closes itself once the link lands. */
  onOpenChange: (open: boolean) => void;
}

/**
 * Links the user's Telegram to the Rooler bot through a deep link — no phone number and no
 * code (that is the `telegram` card's flow). The integrations page mounts it and routes the
 * `telegram-bot` card here, since features can't import each other's UI. A user who isn't
 * linked gets a link straight away; one who is sees their link, with "Link a different
 * account" to replace it. Every attempt asks for a fresh token (single use, short-lived) and
 * polls `/me` until the link lands.
 */
export function TelegramBotConnectDialog({ open, onOpenChange }: TelegramBotConnectDialogProps) {
  // Mounted per open: each one starts from `/me` and a new link, never the last one's.
  if (!open) return null;
  return <ConnectFlow onOpenChange={onOpenChange} />;
}

interface LinkAttempt {
  /** The link before this attempt — a re-link lands as a new connection. */
  previousConnectionUuid: string | null;
  /** When the token was asked for; also tells this attempt from the next one. */
  startedAt: number;
  expired: boolean;
}

function ConnectFlow({ onOpenChange }: Omit<TelegramBotConnectDialogProps, "open">) {
  const linkMutation = useCreateTelegramBotLinkMutation();
  const [attempt, setAttempt] = useState<LinkAttempt | null>(null);

  const token = linkMutation.data;
  const tokenState: LinkTokenState = linkMutation.isPending
    ? "pending"
    : linkMutation.isError
      ? "error"
      : !token
        ? "idle"
        : attempt?.expired
          ? "expired"
          : "ready";

  // Polls only while a live link waits for Start — expiry, success or closing stops it.
  const meQuery = useTelegramBotLinkQuery({
    refetchInterval: tokenState === "ready" ? LINK_POLL_INTERVAL_MS : false,
  });
  const me = meQuery.data;
  const step = connectStep({
    me,
    meLoading: meQuery.isLoading,
    linking: attempt !== null,
    token: tokenState,
  });

  const { mutate: requestLink } = linkMutation;
  const linkedConnectionUuid = me?.linked ? (me.connection_uuid ?? null) : null;
  const startAttempt = useCallback(() => {
    setAttempt({
      previousConnectionUuid: linkedConnectionUuid,
      startedAt: Date.now(),
      expired: false,
    });
    requestLink();
  }, [linkedConnectionUuid, requestLink]);

  // Someone who isn't linked came here to link, so their first link is asked for on its own.
  // The ref keeps StrictMode's double effect from spending two tokens.
  const needsFirstLink = isBotAvailable(me) && !me.linked && attempt === null;
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!needsFirstLink || autoStarted.current) return;
    autoStarted.current = true;
    startAttempt();
  }, [needsFirstLink, startAttempt]);

  // The token dies `expires_in` after it was asked for. The attempt is marked rather than
  // replaced, so a timer left over from an older attempt can't expire a newer one.
  const startedAt = attempt?.startedAt ?? null;
  const expiresIn = token?.expires_in ?? null;
  useEffect(() => {
    if (startedAt === null || expiresIn === null) return;
    const timer = window.setTimeout(
      () =>
        setAttempt((current) =>
          current?.startedAt === startedAt && !current.expired
            ? { ...current, expired: true }
            : current,
        ),
      msUntilExpiry(Date.now(), linkExpiresAt(startedAt, expiresIn)),
    );
    return () => window.clearTimeout(timer);
  }, [startedAt, expiresIn]);

  const announced = useRef(false);
  useEffect(() => {
    if (announced.current || !attempt || !linkDetected(me, attempt.previousConnectionUuid)) return;
    announced.current = true;
    showSuccessToast("Rooler bot connected");
    onOpenChange(false);
  }, [attempt, me, onOpenChange]);

  const close = () => onOpenChange(false);
  const cancelButton = (
    <Button type="button" variant="outline" className={BUTTON_CLASS} onClick={close}>
      Cancel
    </Button>
  );

  let body: ReactNode = null;
  let footer: ReactNode = cancelButton;
  switch (step) {
    case "loading":
      body = (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      );
      break;
    case "unavailable":
      body = (
        <p className="text-sm/5 text-label-secondary">The Rooler bot isn&apos;t available here.</p>
      );
      footer = (
        <Button type="button" variant="outline" className={BUTTON_CLASS} onClick={close}>
          Close
        </Button>
      );
      break;
    case "linked":
      body = me ? <LinkedBody me={me} /> : null;
      footer = (
        <>
          <Button type="button" variant="outline" className={BUTTON_CLASS} onClick={startAttempt}>
            Link a different account
          </Button>
          <Button type="button" className={BUTTON_CLASS} onClick={close}>
            Done
          </Button>
        </>
      );
      break;
    case "requesting":
      body = (
        <div className="flex flex-col gap-4">
          <LinkIntro />
          <Pending>Getting your link…</Pending>
        </div>
      );
      break;
    case "request-failed":
      body = (
        <p role="alert" className="text-sm/5 text-accent-red">
          {linkErrorMessage(linkMutation.error)}
        </p>
      );
      footer = (
        <>
          {cancelButton}
          <Button type="button" className={BUTTON_CLASS} onClick={startAttempt}>
            Try again
          </Button>
        </>
      );
      break;
    case "waiting":
      body = token ? <WaitingBody link={token} /> : null;
      break;
    case "expired":
      body = <p className="text-sm/5 text-label-secondary">This link expired.</p>;
      footer = (
        <>
          {cancelButton}
          <Button type="button" className={BUTTON_CLASS} onClick={startAttempt}>
            Get a new link
          </Button>
        </>
      );
      break;
  }

  return (
    <FormModal open onOpenChange={onOpenChange} title="Rooler bot" footer={footer}>
      {body}
    </FormModal>
  );
}

function LinkIntro() {
  // The link binds to the company only when exactly one is selected; else the bot asks.
  const singleCompanyId = useSingleCompanyId();
  const companies = useKnownAccessibleCompanies() as
    readonly { uuid: string; name: string }[] | undefined;
  const companyName = nameOfUuid(companies ?? [], singleCompanyId);
  return (
    <p className="text-sm/5 text-label-secondary">
      Loads, alerts and approvals from Rooler, right in Telegram. No phone number or code needed.{" "}
      {linkCompanyNote(singleCompanyId ? companyName : null)}
    </p>
  );
}

function Pending({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm/5 text-label-secondary">
      <Loader2 className="size-4 animate-spin text-label-tertiary" aria-hidden="true" />
      {children}
    </p>
  );
}

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children?: ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-tertiary text-xs font-semibold text-label"
      >
        {number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
        <p className="text-sm/5 font-medium text-label">{title}</p>
        {children}
      </div>
    </li>
  );
}

/**
 * The live link. "Open" is a real anchor — a click on it is the user's own, so no popup
 * blocker stands in the way; "Copy link" is for opening it on a phone.
 */
function WaitingBody({ link }: { link: LinkTokenRead }) {
  const bot = atHandle(link.bot_username);
  return (
    <div className="flex flex-col gap-4">
      <LinkIntro />
      <ol className="flex flex-col gap-3">
        <Step number={1} title={`Open ${bot} in Telegram`}>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild className={BUTTON_CLASS}>
              <a href={link.url} target="_blank" rel="noopener noreferrer">
                Open {bot}
                <IconArrowNarrowUpRight className="size-4" />
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              className={BUTTON_CLASS}
              onClick={() => void copyToClipboardWithToast(link.url, "Link")}
            >
              <IconCopy06 className="size-4" />
              Copy link
            </Button>
          </div>
          <p className="text-sm/5 text-label-tertiary">
            Telegram on your phone? Copy the link and open it there.
          </p>
        </Step>
        <Step number={2} title="Tap Start — this window updates by itself." />
      </ol>
      <Pending>Waiting for Telegram…</Pending>
    </div>
  );
}

/** The current link. Blocked, the notice under it carries the "Open" link instead of the row. */
function LinkedBody({ me }: { me: BotLinkRead }) {
  const blocked = isBotBlocked(me);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-xl border border-line px-3 py-2.5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {blocked ? (
            <IconAlertTriangle className="size-5 shrink-0 text-accent-orange" />
          ) : (
            <IconCheckCircle className="size-5 shrink-0 text-accent-green" />
          )}
          <p className="truncate text-sm/5 font-medium text-label">
            {me.telegram_username
              ? `Linked as ${atHandle(me.telegram_username)}`
              : "Linked to your Telegram account"}
          </p>
        </div>
        {me.bot_username && !blocked ? (
          <Button asChild variant="outline" className="h-8 shrink-0 rounded-[10px] px-3">
            <a href={botUrl(me.bot_username)} target="_blank" rel="noopener noreferrer">
              Open {atHandle(me.bot_username)}
              <IconArrowNarrowUpRight className="size-4" />
            </a>
          </Button>
        ) : null}
      </div>
      {blocked && me.bot_username ? <BlockedBotNotice botUsername={me.bot_username} /> : null}
    </div>
  );
}
