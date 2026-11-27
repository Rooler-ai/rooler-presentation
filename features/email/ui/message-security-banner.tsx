"use client";

import { useEffect, useRef, useState } from "react";

import {
  MAIL_SECURITY_ACTION_LABELS,
  VERDICT_RELEASED_MESSAGE,
  VerdictDetailSheet,
  isMailSecurityAction,
  mailSecurityActionTakenLabel,
  useReleaseVerdictMutation,
  type VerdictAction,
} from "@/entities/mail-security";
import type { MailSecurityVerdictDetail, MessageSecurity } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle, IconCheckCircle, IconInfoCircle } from "@/shared/ui/icons";
import { showSuccessToast } from "@/shared/ui/toast-helpers";

import { usePatchMessageSecurity } from "../hooks/use-message-security";
import {
  messageSecurityBannerState,
  securityFromVerdict,
  type MessageSecurityBannerState,
} from "../lib/message-security";

type WarningState = Exclude<MessageSecurityBannerState, "released">;

const WARNING_COPY: Record<WarningState, { title: string; body?: string }> = {
  caution: { title: "Be careful with this message." },
  suspicious: {
    title: "This message looks suspicious.",
    body: "Don't open its links or attachments unless you trust the sender.",
  },
  malicious: {
    title: "This message is likely dangerous.",
    body: "Its links are disabled — opening one asks first. Don't reply or open attachments.",
  },
};

const WARNING_TONE: Record<WarningState, { box: string; icon: string; title: string }> = {
  caution: {
    box: "border-line bg-surface-secondary",
    icon: "text-accent-yellow",
    title: "text-label-secondary",
  },
  suspicious: {
    box: "border-accent-yellow/40 bg-accent-yellow/15",
    icon: "text-accent-yellow",
    title: "text-label",
  },
  malicious: {
    box: "border-accent-red/30 bg-accent-red/10",
    icon: "text-accent-red",
    title: "text-accent-red",
  },
};

/** What the policy did with the message — and, honestly, when it did not apply. */
function actionLine(security: MessageSecurity): string | null {
  if (!isMailSecurityAction(security.action_taken) || security.action_taken === "none") return null;
  if (security.enforced) return `${mailSecurityActionTakenLabel(security.action_taken)}.`;
  return `"${MAIL_SECURITY_ACTION_LABELS[security.action_taken]}" did not apply — the message was left where it was.`;
}

export type MessageSecurityBannerProps = {
  security: MessageSecurity | null | undefined;
  /** The mailbox connection uuid (`EmailGrant.uuid`) the message's thread cache is keyed by. */
  grantUuid: string | undefined;
  /** The provider message id (`MessageResponse.id`). */
  messageId: string;
  /** The verdict sheet opened / closed — a host popover keeps itself open meanwhile. */
  onOverlayOpenChange?: (open: boolean) => void;
  /**
   * A release / block-sender changed the message's `security` — for a host
   * that keeps messages in its own state (the chat sidebar) rather than this
   * feature's thread cache, which the banner patches itself.
   */
  onSecurityChange?: (security: MessageSecurity) => void;
};

/**
 * Mail security's warning on an opened message
 * (docs/guides/cyber_sec/mail-security-frontend.md §1): caution a subtle
 * notice, suspicious a yellow banner, malicious a red one; "You marked this as
 * safe" once released. "Why?" and "Block sender" open the verdict sheet
 * (reasons; address / domain, mailbox or — with `mail_security:manage` — the
 * organization); "This is safe" releases right here. Shown on every provider:
 * on Outlook it is the only label the user gets. The backend sends
 * `security` only in enforce mode, so its presence is the gate.
 */
export function MessageSecurityBanner({
  security,
  grantUuid,
  messageId,
  onOverlayOpenChange,
  onSecurityChange,
}: MessageSecurityBannerProps) {
  const state = messageSecurityBannerState(security);
  const patchSecurity = usePatchMessageSecurity(grantUuid, messageId);
  const [sheetOpen, setSheetOpen] = useState(false);

  /* The sheet outlives the warning (a release from the sheet flips the banner
     to "marked as safe" while the sheet stays open); a row that unmounts with
     the sheet open still lets the host popover go. */
  const overlayRef = useRef({ open: false, onOverlayOpenChange });
  useEffect(() => {
    overlayRef.current.onOverlayOpenChange = onOverlayOpenChange;
  });
  useEffect(
    () => () => {
      if (overlayRef.current.open) overlayRef.current.onOverlayOpenChange?.(false);
    },
    [],
  );
  const openSheet = (open: boolean) => {
    setSheetOpen(open);
    overlayRef.current.open = open;
    onOverlayOpenChange?.(open);
  };

  if (!security || !state) return null;

  const onVerdictUpdated = (verdict: MailSecurityVerdictDetail, action: VerdictAction) => {
    patchSecurity(verdict, security);
    onSecurityChange?.(securityFromVerdict(verdict, security));
    showSuccessToast(
      action === "release"
        ? "Marked as safe. The message is back in your Inbox."
        : "Sender blocked. This message was moved to Spam.",
    );
  };

  return (
    <>
      {state === "released" ? (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-label-secondary">
          <IconCheckCircle className="size-4 shrink-0 text-accent-green" aria-hidden />
          {VERDICT_RELEASED_MESSAGE}
        </div>
      ) : (
        <MessageSecurityWarning
          state={state}
          security={security}
          onOpenSheet={() => openSheet(true)}
          onVerdictUpdated={onVerdictUpdated}
        />
      )}
      {/* The sheet portals out, but its events still bubble through the React
          tree — keep a right-click inside it from opening the message menu. */}
      <div className="contents" onContextMenu={(event) => event.stopPropagation()}>
        <VerdictDetailSheet
          verdictUuid={security.verdict_uuid}
          open={sheetOpen}
          onOpenChange={openSheet}
          onActionSuccess={onVerdictUpdated}
        />
      </div>
    </>
  );
}

function MessageSecurityWarning({
  state,
  security,
  onOpenSheet,
  onVerdictUpdated,
}: {
  state: WarningState;
  security: MessageSecurity;
  onOpenSheet: () => void;
  onVerdictUpdated: (verdict: MailSecurityVerdictDetail, action: VerdictAction) => void;
}) {
  const canUpdateOwn = useCan(PERMISSIONS.PERSONAL_INTEGRATION_UPDATE);
  const canManage = useCan(PERMISSIONS.MAIL_SECURITY_MANAGE);
  const canAct = canUpdateOwn || canManage;
  const release = useReleaseVerdictMutation();

  const copy = WARNING_COPY[state];
  const tone = WARNING_TONE[state];
  const action = actionLine(security);
  const Icon = state === "caution" ? IconInfoCircle : IconAlertTriangle;

  return (
    <div
      role={state === "caution" ? "status" : "alert"}
      className={cn("mb-2 flex flex-col gap-2 rounded-lg border px-2.5 py-2 text-xs", tone.box)}
    >
      <div className="flex items-start gap-2">
        <Icon className={cn("mt-px size-4 shrink-0", tone.icon)} aria-hidden />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className={cn("font-medium", tone.title)}>{copy.title}</span>
          {copy.body ? <span className="text-label-secondary">{copy.body}</span> : null}
          {action ? <span className="text-label-tertiary">{action}</span> : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pl-6">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 px-2.5 text-xs"
          onClick={onOpenSheet}
        >
          Why?
        </Button>
        {canAct ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs"
              disabled={release.isPending}
              onClick={() =>
                release.mutate(
                  { verdictUuid: security.verdict_uuid, approve_sender: false },
                  { onSuccess: (verdict) => onVerdictUpdated(verdict, "release") },
                )
              }
            >
              {release.isPending ? "Marking as safe…" : "This is safe"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs text-accent-red"
              onClick={onOpenSheet}
            >
              Block sender
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}
