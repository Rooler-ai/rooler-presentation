"use client";

import * as React from "react";
import { TelegramDialogRow } from "./telegram-dialog-row";
import { getDialogName } from "../lib/telegram-dialog-format";
import { useDebouncedValue } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { httpStatusOf, logger } from "@/shared/lib";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import { ScrollArea } from "@/shared/ui/components/scroll-area";

import { MessagingView, type MessagingSelectionState } from "./messaging-view";

import {
  CreateLoadTelegramDialog,
  TelegramConnect,
  TelegramSessionSelector,
  useActiveTelegramSession,
  useTelegramSessionsQuery,
  useTelegramAuthActions,
  useIsTelegramLoading,
  useTelegramActiveDialogs,
  useGetDialogById,
  useResolveTelegramEntity,
  looksLikeTelegramIdentifier,
  rememberTelegramEntity,
  getRememberedTelegramEntity,
} from "@/features/telegram";

// Stores and hooks

import type { EnrichedDialogResult as TelegramDialog } from "@/shared/api/generated/models";

import { Search, X, ArrowLeft, EllipsisVertical, MessageSquare } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { useChatSidebar } from "./chat-sidebar";

// ============================================================================
// TELEGRAM SECTION
// ============================================================================

export interface TelegramSectionProps {
  selectedDialogId: number | null;
  onSelectDialog: (dialog: TelegramDialog) => void;
  onBack: () => void;
  className?: string;
}

export function TelegramSection({
  selectedDialogId,
  onSelectDialog,
  onBack,
  className,
}: TelegramSectionProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [messageSearchQuery, setMessageSearchQuery] = React.useState("");
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);
  const [selectionState, setSelectionState] = React.useState<MessagingSelectionState | null>(null);
  const [isCreateLoadDialogOpen, setIsCreateLoadDialogOpen] = React.useState(false);

  // Get sidebar open state for cleanup
  const { open: sidebarOpen } = useChatSidebar();

  const activeSession = useActiveTelegramSession();
  // The panel asks for the session list itself rather than only reading the
  // bootstrap's cache: that read never fetches, so a failed or dropped
  // bootstrap left the list empty and a connected account got the connect
  // screen.
  const sessionsQuery = useTelegramSessionsQuery();
  const telegramSessions = React.useMemo(
    () => sessionsQuery.data?.sessions ?? [],
    [sessionsQuery.data],
  );
  const { activateSession } = useTelegramAuthActions();
  const getDialogById = useGetDialogById();

  /**
   * The panel owns the chat list: it is the screen that shows it, so it is the
   * one that fetches it. Typing a query swaps the list for search results —
   * `useTelegramActiveDialogs` runs both queries and hands back whichever the
   * query string selects, so there is no search-mode flag to keep in step.
   *
   * The debounce is here rather than in the hook: it belongs to this input, and
   * the hook fires on each distinct value it is given.
   */
  const debouncedSearch = useDebouncedValue(searchQuery, 300);
  const {
    dialogs: telegramDialogs,
    isSearching: isSearchMode,
    isLoading: isTelegramLoading,
  } = useTelegramActiveDialogs(activeSession?.uuid, debouncedSearch);

  // Get loading state for session activation (must be called before any early returns)
  const isTelegramAuthLoading = useIsTelegramLoading();

  // Sort dialogs: pinned first, then by last_message_date (newest first)
  // `search-dialogs` only covers existing conversations, so a username the
  // account has never written to finds nothing. Resolve it against Telegram
  // itself and offer the account as a result.
  const shouldResolveEntity =
    isSearchMode &&
    telegramDialogs.length === 0 &&
    !isTelegramLoading &&
    looksLikeTelegramIdentifier(searchQuery);
  const { data: resolved, isFetching: isResolving } = useResolveTelegramEntity(
    activeSession?.uuid,
    shouldResolveEntity ? searchQuery : "",
  );
  const resolvedEntity =
    shouldResolveEntity && resolved?.success ? (resolved.entity ?? null) : null;

  const sortedTelegramDialogs = React.useMemo(() => {
    return [...telegramDialogs].sort((a, b) => {
      // Pinned dialogs always come first
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;

      // Then sort by last_message_date (newest first)
      const dateA = new Date(a.last_message_date || 0).getTime();
      const dateB = new Date(b.last_message_date || 0).getTime();
      return dateB - dateA;
    });
  }, [telegramDialogs]);

  // Closing the sidebar drops the query, which is all "leaving search" means.
  React.useEffect(() => {
    if (!sidebarOpen) setSearchQuery("");
  }, [sidebarOpen]);

  const storedDialog = selectedDialogId ? getDialogById(selectedDialogId) : null;

  // A chat opened straight from a username lookup has no dialog yet — the
  // conversation only becomes one once a message is sent. Resolve it by id so
  // the view (and its composer) can render in the meantime; without this the
  // section falls through to the list and the chat looks unwritable.
  const rememberedEntity = storedDialog ? null : getRememberedTelegramEntity(selectedDialogId);
  const { data: openedEntityResult } = useResolveTelegramEntity(
    activeSession?.uuid,
    selectedDialogId && !storedDialog && !rememberedEntity ? String(selectedDialogId) : "",
  );
  const openedEntity =
    rememberedEntity ??
    (openedEntityResult?.success && openedEntityResult.entity ? openedEntityResult.entity : null);

  const selectedDialog =
    storedDialog ??
    (openedEntity
      ? ({
          id: openedEntity.id,
          type: openedEntity.type,
          title: openedEntity.title ?? null,
          username: openedEntity.username ?? null,
          first_name: openedEntity.first_name ?? null,
          last_name: openedEntity.last_name ?? null,
          phone: openedEntity.phone ?? null,
          is_verified: openedEntity.is_verified,
          is_bot: openedEntity.is_bot,
          unread_count: 0,
        } as TelegramDialog)
      : null);

  // Only a settled, empty list means Telegram is not connected — while it is
  // loading or re-checking, or when it failed, the connect screen would be
  // wrong. A 401/403 is the exception: the session itself is unusable, which
  // is what the provider treats as "connect again" too.
  const sessionsStatus = sessionsQuery.isError ? httpStatusOf(sessionsQuery.error) : undefined;
  const sessionsAuthFailed = sessionsStatus === 401 || sessionsStatus === 403;

  if (telegramSessions.length === 0 && (sessionsQuery.isPending || sessionsQuery.isFetching)) {
    return (
      <div className={cn("flex h-full items-center justify-center", className)}>
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
      </div>
    );
  }

  if (telegramSessions.length === 0 && sessionsQuery.isError && !sessionsAuthFailed) {
    return (
      <div className={cn("flex h-full flex-col p-4", className)}>
        <CompactErrorFallback
          message="Couldn't load your Telegram accounts."
          onRetry={() => void sessionsQuery.refetch()}
        />
      </div>
    );
  }

  if (telegramSessions.length === 0) {
    return (
      <div className={cn("flex flex-col h-full", className)}>
        <TelegramConnect />
      </div>
    );
  }

  // Has sessions but none active - show session selector
  if (!activeSession) {
    return (
      <div className={cn("flex flex-col h-full", className)}>
        <TelegramSessionSelector
          sessions={telegramSessions}
          onSelectSession={(session) => {
            // The selector has no error slot of its own — say it here (F054).
            void activateSession(session.uuid).catch((error: unknown) => {
              logger.captureException(error, { source: "telegram-section/activate-session" });
              showApiErrorToast(error, "Could not switch the Telegram session.");
            });
          }}
          isLoading={isTelegramAuthLoading}
        />
      </div>
    );
  }

  // Show messaging view if a dialog is selected
  if (selectedDialogId && selectedDialog) {
    return (
      <div className={cn("flex flex-col h-full relative", className)}>
        {/* Messaging Header (Figma 2875:67765): circle back, avatar + name, ⋮.
            h-[65px] matches the app topbar so the borders align. */}
        <div className="flex h-[65px] items-center gap-3 border-b border-line px-3 shrink-0 bg-surface">
          {selectionState?.isSelectionMode ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={selectionState.onExitSelectionMode}
              >
                <X className="h-4 w-4" />
              </Button>
              <div className="flex-1">
                <span className="font-semibold text-sm">
                  {selectionState.selectedCount} selected
                </span>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    disabled={selectionState.selectedCount === 0}
                  >
                    <EllipsisVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setIsCreateLoadDialogOpen(true)}>
                    Create Load
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to conversations"
                className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
                <Avatar className="size-[30px]">
                  <AvatarFallback className="bg-[linear-gradient(-42deg,var(--primary)_12.5%,#ffffff_218%)] text-xs font-bold text-white">
                    {getDialogName(selectedDialog).slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <p className="truncate text-base font-medium text-label">
                  {getDialogName(selectedDialog)}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Chat actions"
                    className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label"
                  >
                    <EllipsisVertical className="h-5 w-5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setIsSearchOpen(true)}>
                    <Search className="mr-2 h-4 w-4" />
                    Search in chat
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>

        {/* Search row lives under the header now — the ⋮ menu opens it. */}
        {isSearchOpen && !selectionState?.isSelectionMode ? (
          <div className="flex shrink-0 items-center gap-2 border-b border-line bg-surface px-3 py-2">
            <Input
              type="text"
              placeholder="Search..."
              value={messageSearchQuery}
              onChange={(e) => setMessageSearchQuery(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Escape" && (setIsSearchOpen(false), setMessageSearchQuery(""))
              }
              className="h-9 flex-1 rounded-xl border-line bg-surface-card"
              autoFocus
            />
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => (setIsSearchOpen(false), setMessageSearchQuery(""))}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : null}

        {/* Messaging View */}
        <div className="flex-1 min-h-0">
          <MessagingView
            dialogId={selectedDialogId}
            placeholder="Type your message..."
            allowEdit={true}
            allowDelete={true}
            allowReply={true}
            allowSelection={true}
            allowAttachments={true}
            searchQuery={messageSearchQuery}
            onClearSearch={() => {
              setMessageSearchQuery("");
              setIsSearchOpen(false);
            }}
            onSelectionChange={setSelectionState}
          />
        </div>

        {/* Create Load Dialog */}
        {activeSession && selectionState && (
          <CreateLoadTelegramDialog
            open={isCreateLoadDialogOpen}
            onOpenChange={setIsCreateLoadDialogOpen}
            sessionUuid={activeSession.uuid}
            chatId={selectedDialogId}
            messageIds={selectionState.selectedMessageIds}
            onSuccess={() => {
              selectionState.onExitSelectionMode();
              setSelectionState(null);
            }}
          />
        )}
      </div>
    );
  }

  // Show dialog list
  return (
    <div className={cn("flex flex-col h-full relative overflow-hidden", className)}>
      {/* Search-filter (Figma 2858:53448) — fixed above the list, wired to the
          same debounced dialog search the floating bar used to own. */}
      <div className="shrink-0 px-2 pb-1 pt-3">
        <label className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface-card px-3">
          <Search className="h-5 w-5 shrink-0 text-label-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setSearchQuery("")}
            placeholder="Search..."
            data-chat-rail-search
            className="min-w-0 flex-1 bg-transparent text-sm font-medium text-label outline-none placeholder:text-label-secondary"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="shrink-0 text-label-tertiary hover:text-label"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </label>
      </div>

      {/* Dialog List with scroll */}
      <ScrollArea className="min-h-0 flex-1">
        <div className="px-2 pb-20 pt-1">
          {isTelegramLoading ? (
            <div className="space-y-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg">
                  <div className="h-10 w-10 rounded-full bg-zinc-200 dark:bg-zinc-800 animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-32 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
                    <div className="h-3 w-24 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : telegramDialogs.length === 0 ? (
            resolvedEntity ? (
              <button
                type="button"
                onClick={() => {
                  rememberTelegramEntity(resolvedEntity);
                  onSelectDialog({
                    id: resolvedEntity.id,
                    name:
                      resolvedEntity.title ||
                      [resolvedEntity.first_name, resolvedEntity.last_name]
                        .filter(Boolean)
                        .join(" ") ||
                      resolvedEntity.username ||
                      String(resolvedEntity.id),
                    username: resolvedEntity.username ?? undefined,
                    type: resolvedEntity.type,
                  } as unknown as TelegramDialog);
                }}
                className="flex w-full items-center gap-3 rounded-lg p-3 text-left transition-colors hover:bg-accent/40"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {(resolvedEntity.first_name ?? resolvedEntity.title ?? "?").slice(0, 1)}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-label">
                    {resolvedEntity.title ||
                      [resolvedEntity.first_name, resolvedEntity.last_name]
                        .filter(Boolean)
                        .join(" ") ||
                      resolvedEntity.username}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {resolvedEntity.username ? `@${resolvedEntity.username} · ` : ""}
                    Not in your chats yet — open to start one
                  </span>
                </span>
              </button>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
                  <MessageSquare className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">
                  {isResolving
                    ? "Looking this up on Telegram…"
                    : searchQuery
                      ? "No conversations found"
                      : "No conversations available"}
                </p>
              </div>
            )
          ) : (
            sortedTelegramDialogs.map((dialog) => (
              <TelegramDialogRow
                key={dialog.id}
                dialog={dialog}
                isSelected={selectedDialogId === dialog.id}
                onSelect={onSelectDialog}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
