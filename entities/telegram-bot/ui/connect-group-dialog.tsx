"use client";

import { useEffect, useRef, useState } from "react";

import type { GroupConnectCodeRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { CopyValue, FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconCheckCircle } from "@/shared/ui/icons";

import { useCreateGroupConnectCodeMutation } from "../hooks/use-telegram-groups";
import {
  botHandle,
  findConnectedGroup,
  groupTitle,
  minutesLeft,
  snapshotGroups,
  type GroupSnapshot,
} from "../lib/group-settings";
import type { GroupConnectPurpose, WatchedGroup } from "../model/group";

const POLL_MS = 3_000;

const PURPOSE_LABELS: Record<"general" | "safety_events", { label: string; description: string }> =
  {
    general: {
      label: "Operations",
      description: "Loads, driver requests, issues and PTI. Safety events stay off.",
    },
    safety_events: {
      label: "Safety events",
      description:
        "Safety events with review buttons. A group new to Rooler gets nothing else; a group connected before keeps its other switches.",
    },
  };

const purposeValue = (purpose: GroupConnectPurpose) => purpose ?? "general";

export type ConnectTelegramGroupDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * What the code may be for. One entry: the code is made as the dialog opens.
   * Several: the dialog asks first (the viewer's permissions decide the list).
   */
  purposes: readonly GroupConnectPurpose[];
  /** The groups the page shows now — the dialog watches it for the new one. */
  groups: readonly WatchedGroup[] | undefined;
  /** Refetch `groups` — called every 3 s while the code is live. */
  poll: () => unknown;
  /** Attribute the connected group to this one driver instead of just the company. */
  driverUuid?: string | null;
};

/**
 * "Connect a group": a single-use `/connect` command (copy button), the bot to
 * add, the Topics hint for safety groups, then a poll of the page's group list
 * until the group shows up (or the code expires — "Get a new code").
 */
export function ConnectTelegramGroupDialog({
  open,
  onOpenChange,
  purposes,
  groups,
  poll,
  driverUuid,
}: ConnectTelegramGroupDialogProps) {
  // A fresh attempt (and code) every time the dialog opens.
  const [attempt, setAttempt] = useState(0);
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setAttempt((n) => n + 1);
      }}
      title="Connect a Telegram group"
      size="sm"
    >
      {open ? (
        <ConnectGroupBody
          key={attempt}
          purposes={purposes}
          groups={groups}
          poll={poll}
          driverUuid={driverUuid}
          onDone={() => {
            onOpenChange(false);
            setAttempt((n) => n + 1);
          }}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : null}
    </FormModal>
  );
}

function ConnectGroupBody({
  purposes,
  groups,
  poll,
  driverUuid,
  onDone,
  onRetry,
}: Pick<ConnectTelegramGroupDialogProps, "purposes" | "groups" | "poll" | "driverUuid"> & {
  onDone: () => void;
  onRetry: () => void;
}) {
  const create = useCreateGroupConnectCodeMutation();
  const asksPurpose = purposes.length > 1;
  const [purpose, setPurpose] = useState<GroupConnectPurpose>(purposes[0] ?? null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  /** When the code was shown — a group stamped `connected_at` since then is the one. */
  const [shownAt, setShownAt] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<GroupSnapshot | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const groupsRef = useRef(groups);
  const pollRef = useRef(poll);
  useEffect(() => {
    groupsRef.current = groups;
    pollRef.current = poll;
  });

  const startRef = useRef((chosen: GroupConnectPurpose) =>
    create.mutate(
      { purpose: chosen, driverUuid },
      {
        onSuccess: (read) => {
          const at = Date.now();
          setShownAt(at);
          setExpiresAt(at + read.expires_in * 1000);
          setNow(at);
          if (groupsRef.current) setSnapshot(snapshotGroups(groupsRef.current));
        },
      },
    ),
  );
  const start = (chosen: GroupConnectPurpose) => startRef.current(chosen);

  // One purpose: make the code right away (once, StrictMode included).
  const started = useRef(false);
  const firstPurpose = purposes[0] ?? null;
  useEffect(() => {
    if (asksPurpose || started.current) return;
    started.current = true;
    startRef.current(firstPurpose);
  }, [asksPurpose, firstPurpose]);

  // The list wasn't loaded when the code came back: compare against its first read.
  useEffect(() => {
    if (expiresAt !== null && snapshot === null && groups) setSnapshot(snapshotGroups(groups));
  }, [expiresAt, snapshot, groups]);

  const connected = snapshot
    ? findConnectedGroup(snapshot, groups, shownAt ?? undefined)
    : undefined;
  const expired = expiresAt !== null && now >= expiresAt;
  const live = expiresAt !== null && !expired && !connected;

  useEffect(() => {
    if (!live) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1_000);
    const refetch = window.setInterval(
      () => void Promise.resolve(pollRef.current()).catch(logger.captureException),
      POLL_MS,
    );
    return () => {
      window.clearInterval(tick);
      window.clearInterval(refetch);
    };
  }, [live]);

  const code: GroupConnectCodeRead | undefined = create.data;
  const minutes = expiresAt !== null ? minutesLeft(expiresAt, now) : 0;
  const shownPurpose = code ? (create.variables?.purpose ?? null) : purpose;

  if (asksPurpose && create.isIdle) {
    return (
      <div className="flex flex-col gap-4">
        <RadioGroup
          value={purposeValue(purpose)}
          onValueChange={(value) => setPurpose(value === "safety_events" ? "safety_events" : null)}
          aria-label="What the group receives"
        >
          {purposes.map((option) => {
            const value = purposeValue(option);
            const text = PURPOSE_LABELS[value];
            return (
              <label
                key={value}
                htmlFor={`connect-purpose-${value}`}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2.5"
              >
                <RadioGroupItem id={`connect-purpose-${value}`} value={value} className="mt-0.5" />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-label">{text.label}</span>
                  <span className="text-xs leading-[18px] text-label-secondary">
                    {text.description}
                  </span>
                </span>
              </label>
            );
          })}
        </RadioGroup>
        <div className="flex justify-end">
          <Button type="button" className="h-9 rounded-[10px]" onClick={() => start(purpose)}>
            Get a connect code
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 text-sm/5 text-label">
      {connected ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-line bg-surface-secondary px-3 py-2.5"
        >
          <IconCheckCircle className="size-5 shrink-0 text-accent-green" aria-hidden />
          <span>
            <span className="font-medium">{groupTitle(connected)}</span> is connected.
          </span>
        </div>
      ) : create.isPending || create.isIdle ? (
        <Skeleton className="h-24 w-full rounded-lg" />
      ) : code && !expired ? (
        <ol className="flex list-decimal flex-col gap-3 pl-5">
          <li>
            Add <span className="font-medium">{botHandle(code.bot_username)}</span> to the Telegram
            group as a member.
          </li>
          <li className="flex flex-col gap-1.5">
            <span>Send this message in the group:</span>
            <span className="inline-flex items-center gap-2 self-start rounded-lg bg-surface-secondary px-3 py-2 font-mono">
              <CopyValue value={code.command} copyTitle="command" />
            </span>
            <span className="text-[13px] text-label-secondary">
              The code works once and expires in {minutes} {minutes === 1 ? "minute" : "minutes"}.
            </span>
          </li>
          <li className="flex items-center gap-2 text-label-secondary">
            <Spinner className="size-4" />
            Waiting for the group…
          </li>
        </ol>
      ) : expired ? (
        <p className="text-label-secondary">The code expired before the group was connected.</p>
      ) : (
        <p className="text-label-secondary">The code couldn’t be created.</p>
      )}

      {shownPurpose === "safety_events" && !connected ? (
        <div className="flex flex-col gap-2 rounded-lg bg-surface-secondary px-4 py-3 text-[13px]/5">
          <p>
            For one topic per driver: turn on Topics and make the bot an admin with Manage topics.
            Events with no driver go to “Unassigned events”. Otherwise messages go to the main chat.
          </p>
          <p className="text-label-secondary">
            Staff linked to Rooler can reply to an event the bot posted and the assistant answers in
            the same topic, with their own permissions.
          </p>
        </div>
      ) : null}

      <div className="flex justify-end gap-2">
        {expired || create.isError ? (
          <Button type="button" variant="outline" className="h-9 rounded-[10px]" onClick={onRetry}>
            Get a new code
          </Button>
        ) : null}
        <Button type="button" className="h-9 rounded-[10px]" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
