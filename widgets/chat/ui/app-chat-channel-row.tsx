"use client";

import { LogOut, Trash2 } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/shared/ui/components/context-menu";
import { cn } from "@/shared/lib/cn";
import { formatRailDate, initialsOf, type ChannelRead } from "@/features/app-chat";

export interface AppChatChannelRowProps {
  channel: ChannelRead;
  /** Current user, so a 1-on-1 channel can be named after the other person. */
  currentUserUuid: string | null;
  isActive: boolean;
  onSelect: () => void;
  /** Right-click action. Deleting is the creator's; everyone else leaves. */
  onRemove: () => void;
}

/**
 * Two gradient rings alternate down the rail (Figma 2882:68277) — the design
 * has no per-user colour, so the channel uuid picks one deterministically and
 * the list stops looking like one repeated avatar.
 */
const AVATAR_GRADIENTS = [
  "linear-gradient(227.6deg, rgb(31,123,209) 12.5%, rgb(255,255,255) 218.55%)",
  "linear-gradient(227.6deg, rgb(88,121,150) 12.5%, rgb(255,255,255) 218.55%)",
] as const;

function gradientFor(uuid: string): string {
  let sum = 0;
  for (const char of uuid) sum += char.charCodeAt(0);
  return AVATAR_GRADIENTS[sum % AVATAR_GRADIENTS.length] as string;
}

/**
 * Resolves what to call a channel: its own name if it has one, otherwise the
 * other participant of a 1-on-1 (the backend does not name direct messages).
 */
export function channelTitle(channel: ChannelRead, currentUserUuid: string | null): string {
  if (channel.name?.trim()) return channel.name.trim();
  const others = (channel.participants ?? []).filter((p) => p.user?.uuid !== currentUserUuid);
  const named = others.map((p) => p.user?.full_name).filter(Boolean) as string[];
  if (named.length > 0) return named.join(", ");
  return "Untitled chat";
}

export function AppChatChannelRow({
  channel,
  currentUserUuid,
  isActive,
  onSelect,
  onRemove,
}: AppChatChannelRowProps) {
  const title = channelTitle(channel, currentUserUuid);
  const preview = channel.last_message?.preview || channel.last_message?.content || "";
  const unread = channel.unread_count ?? 0;
  // Only the creator may delete a channel; a participant can only leave one.
  const isOwner = Boolean(currentUserUuid) && channel.created_by?.uuid === currentUserUuid;

  return (
    <ContextMenu modal={false}>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          onClick={onSelect}
          className={cn(
            "flex w-full flex-col items-end gap-2.5 rounded-[14px] px-2.5 pt-2.5 text-left transition-colors",
            "hover:bg-surface-secondary",
            isActive && "bg-surface-secondary",
          )}
        >
          <div className="flex w-full items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <Avatar className="size-[42px] shrink-0">
                {channel.logo_url ? <AvatarImage src={channel.logo_url} alt="" /> : null}
                <AvatarFallback
                  className="text-base font-bold leading-[22px] text-white"
                  style={{ backgroundImage: gradientFor(channel.uuid) }}
                >
                  {initialsOf(title)}
                </AvatarFallback>
              </Avatar>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-base font-medium leading-6 text-label">{title}</span>
                <span className="truncate text-[13px] leading-[18px] text-label-secondary">
                  {preview}
                </span>
              </span>
            </div>

            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className="whitespace-nowrap text-xs leading-[22px] text-label-tertiary">
                {formatRailDate(channel.last_message?.created_at ?? channel.updated_at)}
              </span>
              {unread > 0 ? (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-[14px] text-white">
                  {unread > 99 ? "99+" : unread}
                </span>
              ) : null}
            </span>
          </div>

          {/* Hairline that stops short of the row edges, as in the design. */}
          <span className="h-px w-[calc(100%-16px)] bg-line" aria-hidden />
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-[150px] rounded-[20px] p-2.5">
        <ContextMenuItem
          // Deferred past the menu's own close — see AppChatMessageMenu.
          onSelect={() => window.setTimeout(onRemove, 0)}
          className="gap-2 text-accent-red focus:text-accent-red"
        >
          {isOwner ? <Trash2 className="size-[18px]" /> : <LogOut className="size-[18px]" />}
          {isOwner ? "Delete chat" : "Leave chat"}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
