"use client";

import * as React from "react";
import { MessageSquare, Search } from "lucide-react";

import {
  useChannelsQuery,
  useDeleteChannelMutation,
  useLeaveChannelMutation,
  type ChannelRead,
} from "@/features/app-chat";
import { useUser } from "@/entities/user";
import { cn } from "@/shared/lib/cn";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";

import { AppChatChannelRow } from "./app-chat-channel-row";
import { AppChatNewChat } from "./app-chat-new-chat";
import { AppChatThread } from "./app-chat-thread";

export interface AppChatSectionProps {
  /** Open channel, or null while the rail is showing. */
  selectedChannelUuid: string | null;
  onSelectChannel: (channel: ChannelRead) => void;
  onBack: () => void;
  /** "Add new chat" is open — it replaces the rail, header included. */
  isCreating?: boolean;
  onCloseCreate?: () => void;
  className?: string;
}

/**
 * App chat (Figma 2882:68277 rail, 2875:67375 thread) — the in-app
 * conversation section of the chat panel, beside Telegram and Email.
 *
 * One column that swaps between the channel rail and an open thread, matching
 * how the Telegram and Email sections behave in the same panel.
 */
export function AppChatSection({
  selectedChannelUuid,
  onSelectChannel,
  onBack,
  isCreating = false,
  onCloseCreate,
  className,
}: AppChatSectionProps) {
  const [search, setSearch] = React.useState("");
  const user = useUser();
  const currentUserUuid = user?.uuid ?? null;

  const { data, isLoading } = useChannelsQuery(search);
  const channels = data?.channels ?? [];

  const deleteChannel = useDeleteChannelMutation();
  const leaveChannel = useLeaveChannelMutation();
  const [pendingRemove, setPendingRemove] = React.useState<ChannelRead | null>(null);
  // Deleting is the creator's privilege; every other participant can only leave.
  const isOwnerOfPending =
    Boolean(currentUserUuid) && pendingRemove?.created_by?.uuid === currentUserUuid;

  const handleRemove = async () => {
    if (!pendingRemove) return;
    const target = pendingRemove;
    const owned = isOwnerOfPending;
    setPendingRemove(null);
    try {
      if (owned) {
        await deleteChannel.mutateAsync(target.uuid);
        showSuccessToast("Chat deleted");
      } else {
        await leaveChannel.mutateAsync(target.uuid);
        showSuccessToast("You left the chat");
      }
      // The open thread would point at a channel that is gone.
      if (target.uuid === selectedChannelUuid) onBack();
    } catch (error) {
      showApiErrorToast(error, owned ? "Could not delete the chat." : "Could not leave the chat.");
    }
  };

  const selectedChannel = channels.find((channel) => channel.uuid === selectedChannelUuid) ?? null;

  if (isCreating) {
    return (
      <AppChatNewChat
        className={className}
        onClose={() => onCloseCreate?.()}
        // Straight into the new conversation — that is what the operator came
        // here to do, and it doubles as confirmation the channel exists.
        onCreated={(channel) => onSelectChannel(channel)}
      />
    );
  }

  if (selectedChannelUuid) {
    return (
      <div className={cn("flex h-full min-h-0 flex-col", className)}>
        <AppChatThread
          channel={selectedChannel}
          channelUuid={selectedChannelUuid}
          currentUserUuid={currentUserUuid}
          onBack={onBack}
        />
      </div>
    );
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col gap-3 bg-surface p-4", className)}>
      <div className="flex h-10 shrink-0 items-center gap-2 rounded-[12px] border border-line bg-surface-card px-3">
        <Search className="size-5 shrink-0 text-label-secondary" aria-hidden />
        <input
          data-chat-rail-search
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search..."
          aria-label="Search chats"
          className="min-w-0 flex-1 bg-transparent text-sm text-label outline-none placeholder:text-label-secondary"
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {isLoading && channels.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner />
          </div>
        ) : channels.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-surface-card">
              <MessageSquare className="h-6 w-6 text-label-tertiary" />
            </div>
            <div>
              <p className="text-sm font-medium text-label">
                {search.trim() ? "No chats match that search" : "No chats yet"}
              </p>
              <p className="mt-1 text-sm text-label-tertiary">
                {search.trim()
                  ? "Try a different name."
                  : "Start one from the add button in the panel header."}
              </p>
            </div>
          </div>
        ) : (
          channels.map((channel) => (
            <AppChatChannelRow
              key={channel.uuid}
              channel={channel}
              currentUserUuid={currentUserUuid}
              isActive={channel.uuid === selectedChannelUuid}
              onSelect={() => onSelectChannel(channel)}
              onRemove={() => setPendingRemove(channel)}
            />
          ))
        )}
      </div>

      <ConfirmDialog
        open={pendingRemove !== null}
        onOpenChange={(open) => (!open ? setPendingRemove(null) : undefined)}
        title={isOwnerOfPending ? "Delete chat?" : "Leave chat?"}
        description={
          isOwnerOfPending
            ? "The conversation is removed for everyone in it."
            : "You stop receiving messages from this conversation."
        }
        confirmLabel={isOwnerOfPending ? "Delete" : "Leave"}
        onConfirm={() => void handleRemove()}
      />
    </div>
  );
}
