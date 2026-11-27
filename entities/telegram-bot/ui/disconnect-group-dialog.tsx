"use client";

import { ConfirmDialog } from "@/shared/ui";

import {
  useDisconnectTelegramGroupMutation,
  type GroupWriteOptions,
} from "../hooks/use-telegram-groups";
import { groupTitle } from "../lib/group-settings";
import type { WatchedGroup } from "../model/group";

export type DisconnectTelegramGroupDialogProps = GroupWriteOptions & {
  /** The group to disconnect; `null` keeps the dialog closed. */
  group: WatchedGroup | null;
  onClose: () => void;
};

/** Confirms `DELETE /telegram-bot/groups/{uuid}` — the bot stops posting and answering there. */
export function DisconnectTelegramGroupDialog({
  group,
  onClose,
  onChanged,
}: DisconnectTelegramGroupDialogProps) {
  const disconnect = useDisconnectTelegramGroupMutation({ onChanged });
  return (
    <ConfirmDialog
      open={group !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={group ? `Disconnect ${groupTitle(group)}?` : "Disconnect the group?"}
      description="Rooler stops posting to this group and answering there. The bot stays in the chat — remove it in Telegram if you want it gone. Send /connect there again to bring it back."
      confirmLabel="Disconnect"
      pendingLabel="Disconnecting…"
      isPending={disconnect.isPending}
      onConfirm={() => {
        if (!group) return;
        disconnect.mutate(group.uuid, { onSuccess: onClose });
      }}
    />
  );
}
