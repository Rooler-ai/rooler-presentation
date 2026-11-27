import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import React from "react";
import { cn } from "@/shared/lib/cn";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import { Badge } from "@/shared/ui/components/badge";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/shared/ui/components/context-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { MailOpen, CircleCheckIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog, showSuccessToast } from "@/shared/ui";
import {
  deleteTelegramDialog,
  TELEGRAM_DIALOG_DELETE_ENABLED,
  useActiveTelegramSession,
} from "@/features/telegram";
import { useCreateTelegramAttribute } from "@/entities/telegram-attribute";
import { markTelegramMessagesAsRead } from "@/features/telegram";
import type { EnrichedDialogResult as TelegramDialog } from "@/shared/api/generated/models";
import { getDialogName, getDialogInitials, getDialogIcon } from "../lib/telegram-dialog-format";

interface TelegramDialogRowProps {
  dialog: TelegramDialog;
  isSelected: boolean;
  onSelect: (dialog: TelegramDialog) => void;
}

/**
 * One Telegram dialog in the section list: avatar + type icon, name/username,
 * unread badge, hover "mark as read" action, and a right-click menu (Pin,
 * Delete chat). Owns its own hover state and talks to the telegram
 * session/attribute stores directly.
 */
export function TelegramDialogRow({ dialog, isSelected, onSelect }: TelegramDialogRowProps) {
  const [isHovered, setIsHovered] = React.useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const activeSession = useActiveTelegramSession();
  const { mutateAsync: createTelegramAttribute } = useCreateTelegramAttribute();

  const dialogName = getDialogName(dialog);
  const truncatedName = dialogName.length > 25 ? dialogName.slice(0, 25) + "..." : dialogName;
  const truncatedUsername =
    dialog.username && dialog.username.length > 20
      ? dialog.username.slice(0, 20) + "..."
      : dialog.username;
  const unreadCount = dialog.unread_count ?? 0;
  const hasUnread = unreadCount > 0;
  const lastMessageDate = dialog.last_message_date
    ? new Date(dialog.last_message_date).toLocaleDateString("en-US", {
        month: "2-digit",
        day: "2-digit",
        year: "numeric",
      })
    : null;

  const handleDelete = async () => {
    if (!activeSession) return;
    setIsDeleting(true);
    try {
      await deleteTelegramDialog({ session_uuid: activeSession.uuid, chat_id: dialog.id });
      setIsConfirmingDelete(false);
      showSuccessToast("Chat deleted");
    } catch (error: unknown) {
      // Reported by the interceptor; only the user-facing side is ours (F051).
      showApiErrorToast(error, "Could not delete the chat.");
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Opening the confirmation from inside a closing menu stacks two dismissable
   * layers in the same tick, which is how the panel ends up unclickable.
   * Letting the menu finish first keeps them apart.
   */
  const afterClose = (action: () => void) => () => {
    window.setTimeout(action, 0);
  };

  return (
    /*
     * `modal={false}`: a modal Radix menu locks `pointer-events` on <body> and
     * unlocks it on close, and a row that disappears mid-close never runs the
     * cleanup. Without the lock there is nothing left to restore.
     */
    <ContextMenu modal={false}>
      <ContextMenuTrigger asChild>
        {/* infoItem (Figma 2858:53837): 42px avatar, 16px name over a 13px
            secondary line, date top-right, separator inset past the avatar.
            Selection = a full-card primary wash. */}
        <div
          className={cn(
            "w-full flex flex-col rounded-[14px] px-2.5 pt-2.5 transition-colors relative group text-left",
            isSelected ? "bg-primary-disabled-light" : "hover:bg-surface-secondary",
          )}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <div className="flex w-full items-start gap-2">
            {/* Avatar - outside the button so it stays in place */}
            <div className="relative shrink-0">
              <Avatar className="size-[42px]">
                <AvatarFallback className="bg-[linear-gradient(-42deg,var(--primary)_12.5%,#ffffff_218%)] text-base font-bold text-white">
                  {getDialogInitials(dialog)}
                </AvatarFallback>
              </Avatar>
              <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-background flex items-center justify-center">
                <div className="h-3.5 w-3.5 rounded-full bg-muted flex items-center justify-center">
                  {getDialogIcon(dialog.type)}
                </div>
              </div>
            </div>

            {/* Name and username - clickable area */}
            <button onClick={() => onSelect(dialog)} className="flex-1 min-w-0 text-left">
              <p
                className={cn(
                  "truncate text-base leading-6 font-medium text-label",
                  hasUnread && "font-semibold",
                )}
              >
                {truncatedName}
              </p>
              {truncatedUsername && dialog.type === "user" && (
                <p className="truncate text-[13px] leading-[18px] text-label-secondary">
                  @{truncatedUsername}
                </p>
              )}
            </button>

            {lastMessageDate && (
              <span className="shrink-0 text-xs leading-[22px] text-label-tertiary">
                {lastMessageDate}
              </span>
            )}

            {/* Action buttons - appear on hover */}
            <div
              className={cn(
                "flex items-center gap-1 shrink-0 transition-opacity",
                isHovered ? "opacity-100" : "opacity-0 pointer-events-none",
              )}
            >
              {/* Mark as Read - only show if unread */}
              {hasUnread && (
                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!activeSession) return;
                          // Emit mark read event via WebSocket - the response will update the store
                          markTelegramMessagesAsRead({
                            session_uuid: activeSession.uuid,
                            chat_id: String(dialog.id),
                          });
                          toast.custom(() => (
                            <div className="rounded-md border border-green-500/50 px-4 py-3 text-green-600 bg-background shadow-lg">
                              <p className="text-sm">
                                <MailOpen
                                  className="me-3 -mt-0.5 inline-flex opacity-60"
                                  size={16}
                                  aria-hidden="true"
                                />
                                Marked as read
                              </p>
                            </div>
                          ));
                        }}
                        className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                      >
                        <MailOpen className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">
                      Mark as read
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>

            {/* Unread badge - hide when action buttons are showing */}
            {hasUnread && !isHovered && (
              <Badge
                variant="default"
                className="h-5 min-w-5 rounded-full px-1.5 font-mono tabular-nums shrink-0"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </Badge>
            )}
          </div>

          {/* Separator starts past the avatar column, like the mock's inset line. */}
          <div className="ml-[50px] mt-2.5 h-px w-auto self-stretch bg-line" aria-hidden />
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem
          onClick={async () => {
            if (!activeSession) return;
            try {
              await createTelegramAttribute({
                entity_id: String(dialog.id),
                session_uuid: activeSession.uuid,
                entity_name: getDialogName(dialog),
                workflow_status: "pinned",
              });
              toast.custom(() => (
                <div className="rounded-md border border-green-500/50 px-4 py-3 text-green-600 bg-background shadow-lg">
                  <p className="text-sm">
                    <CircleCheckIcon
                      className="me-3 -mt-0.5 inline-flex opacity-60"
                      size={16}
                      aria-hidden="true"
                    />
                    Dialog pinned
                  </p>
                </div>
              ));
            } catch (error: unknown) {
              showApiErrorToast(error, "Could not pin the chat.");
            }
          }}
        >
          Pin
        </ContextMenuItem>

        {TELEGRAM_DIALOG_DELETE_ENABLED ? (
          <ContextMenuItem
            className="gap-2 text-accent-red focus:text-accent-red"
            onSelect={afterClose(() => setIsConfirmingDelete(true))}
          >
            <Trash2 className="size-[18px]" />
            Delete chat
          </ContextMenuItem>
        ) : null}
      </ContextMenuContent>

      <ConfirmDialog
        open={isConfirmingDelete}
        onOpenChange={(open) => (!open ? setIsConfirmingDelete(false) : undefined)}
        title={`Delete the chat with ${dialogName}?`}
        description="The conversation is removed from your Telegram account. This cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={isDeleting}
        onConfirm={() => void handleDelete()}
      />
    </ContextMenu>
  );
}
