"use client";

import { ConfirmDialog } from "@/shared/ui";

import type { ConnectionRead } from "../api/integrations-requests";
import { connectionScope } from "../lib/scope";

interface RemoveConnectionDialogProps {
  connection: ConnectionRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  onConfirm: () => void;
}

/** "Remove this connection?" — shared by the connection card and the detail page. */
export function RemoveConnectionDialog({
  connection,
  open,
  onOpenChange,
  isPending,
  onConfirm,
}: RemoveConnectionDialogProps) {
  // Removing a Telegram row signs that account out of Rooler — the copy must say that.
  const isTelegram = connection.provider_key === "telegram";
  // The Rooler bot is a different module: removing its link only stops its messages.
  const isRoolerBot = connection.provider_key === "telegram-bot";
  // An organization connection is every company's: removing it from one company page removes it for all.
  const isOrganizationWide = connectionScope(connection) === "organization";

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Remove this connection?"
      description={
        isTelegram ? (
          <>
            Your Telegram account will be logged out of Rooler and removed. Chats stay in Telegram —
            connect again any time from the Telegram card.
          </>
        ) : isRoolerBot ? (
          <>
            The Rooler bot will stop messaging you. Link it again any time from the Rooler bot card.
          </>
        ) : isOrganizationWide ? (
          <>
            {connection.provider_display_name} is connected for the whole organization — it will
            stop syncing for every company. You can wire it up again any time from More to connect.
          </>
        ) : (
          <>
            {connection.provider_display_name} will stop syncing. You can wire it up again any time
            from More to connect.
          </>
        )
      }
      confirmLabel="Remove"
      pendingLabel="Removing…"
      cancelLabel="Keep it"
      isPending={isPending}
      onConfirm={onConfirm}
    />
  );
}
