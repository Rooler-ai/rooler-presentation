"use client";

import * as React from "react";
import { Copy, Pencil, Trash2 } from "lucide-react";

import { hasVisibleText, type MessageRead } from "@/features/app-chat";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/shared/ui/components/context-menu";
import { breadcrumb } from "@/shared/lib";
import { showErrorToast, showSuccessToast } from "@/shared/ui";

export interface AppChatMessageMenuProps {
  message: MessageRead;
  isOwn: boolean;
  onEdit: () => void;
  onDelete: () => void;
  children: React.ReactNode;
}

/**
 * Right-click / two-finger-tap menu on a message bubble (Figma 2882:67829).
 *
 * Editing and deleting are the sender's own privileges (the backend rejects
 * anyone else, and edits only inside a 24h window), so those two items only
 * appear on own messages. "Copy text" is hidden on attachment-only messages,
 * which carry no caption to copy.
 */
export function AppChatMessageMenu({
  message,
  isOwn,
  onEdit,
  onDelete,
  children,
}: AppChatMessageMenuProps) {
  const canCopy = hasVisibleText(message.content);
  const items = canCopy || isOwn;

  /**
   * Opening a modal dialog from inside a closing menu stacks two dismissable
   * layers in the same tick, which is the other half of the stuck-overlay
   * problem. Letting the menu finish first keeps them apart.
   */
  const afterClose = (action: () => void) => () => {
    window.setTimeout(action, 0);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      showSuccessToast("Message copied");
    } catch {
      // Clipboard access is a permission outcome, not a defect — trail only.
      breadcrumb("ui.clipboard", "copy denied", { messageUuid: message.uuid }, "warning");
      showErrorToast("Could not copy to clipboard.");
    }
  };

  // Nothing to offer (a foreign attachment-only message) — no menu at all,
  // rather than an empty popup on right-click.
  if (!items) return <>{children}</>;

  return (
    /*
     * `modal={false}` is load-bearing. A modal Radix menu locks
     * `pointer-events` on <body> and unlocks it on close — but deleting a
     * message unmounts this very menu while it is still closing, so the
     * cleanup never runs and the whole panel stays unclickable. Without the
     * lock there is nothing left to restore.
     */
    <ContextMenu modal={false}>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-[150px] rounded-[20px] p-2.5">
        {canCopy ? (
          <ContextMenuItem onSelect={() => void handleCopy()} className="gap-2">
            <Copy className="size-[18px]" />
            Copy text
          </ContextMenuItem>
        ) : null}

        {isOwn && canCopy ? (
          <ContextMenuItem onSelect={afterClose(onEdit)} className="gap-2">
            <Pencil className="size-[18px]" />
            Edit
          </ContextMenuItem>
        ) : null}

        {isOwn ? (
          <>
            {canCopy ? <ContextMenuSeparator /> : null}
            <ContextMenuItem
              onSelect={afterClose(onDelete)}
              className="gap-2 text-accent-red focus:text-accent-red"
            >
              <Trash2 className="size-[18px]" />
              Delete
            </ContextMenuItem>
          </>
        ) : null}
      </ContextMenuContent>
    </ContextMenu>
  );
}
