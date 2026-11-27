"use client";

import * as React from "react";
import { cn } from "@/shared/lib/cn";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";
import { IconUserPlus01 } from "@/shared/ui/icons";
import { X } from "lucide-react";
import { AppChatSection } from "./app-chat-section";
import { TelegramSection } from "./telegram-section";
import { TelegramNewContact } from "./telegram-new-contact";
import { EmailNewChat } from "./email-new-chat";
import { EmailSection } from "./email-section";
import { useChatSidebarOptional } from "./chat-sidebar";
import { useEmailThreadsStore } from "@/entities/email";
import { useTelegramDialogsUnreadCount } from "@/features/telegram";
import { useChannelsQuery } from "@/features/app-chat";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useChatUrlParams } from "../hooks";

interface ChatPanelTabsProps {
  className?: string;
}

/** Counter chip on a segmented tab (Figma 2858:53385). Shown while anything is
 * unread — including on the active tab, where the border keeps the white
 * circle readable on the white pill. */
function TabUnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="flex size-5 items-center justify-center rounded-full border border-line bg-surface text-[10px] font-semibold leading-[14px] text-label">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function ChatPanelTabs({ className }: ChatPanelTabsProps) {
  const { searchParams, updateUrlParams } = useChatUrlParams();
  const sidebar = useChatSidebarOptional();
  // The mailbox routes need `email:read` (owner_operator / driver get 403):
  // without it the Email tab is not offered; composing needs `email:send`.
  const canReadEmail = useCan(PERMISSIONS.EMAIL_READ);
  const canSendEmail = useCan(PERMISSIONS.EMAIL_SEND);

  // Get unread counts for badges
  const getEmailUnreadCount = useEmailThreadsStore((state) => state.getUnreadCount);
  const telegramUnreadCount = useTelegramDialogsUnreadCount();
  const emailUnreadCount = getEmailUnreadCount();
  // The channel rail already carries per-channel unread counts, so the tab
  // badge is their sum rather than another endpoint.
  const { data: appChatChannels } = useChannelsQuery();
  const appChatUnreadCount = (appChatChannels?.channels ?? []).reduce(
    (sum, channel) => sum + (channel.unread_count ?? 0),
    0,
  );

  // Determine active tab based on URL params
  const selectedDialogId = searchParams.get("chat_id");
  const selectedThreadId = searchParams.get("thread_id");
  const selectedChannelUuid = searchParams.get("app_channel");
  const isCreatingAppChat = searchParams.get("app_new_chat") === "1";
  const isComposingEmail = searchParams.get("email_new") === "1";
  const isAddingTelegramContact = searchParams.get("telegram_new") === "1";
  const selectedGrantUuid = searchParams.get("grant_uuid") || undefined;

  const [tabState, setActiveTab] = React.useState<string>(() => {
    if (selectedThreadId) return "email";
    if (selectedChannelUuid) return "app-chat";
    return "telegram";
  });

  // Update tab when URL changes
  React.useEffect(() => {
    if (selectedThreadId) {
      setActiveTab("email");
    } else if (selectedDialogId) {
      setActiveTab("telegram");
    } else if (selectedChannelUuid) {
      setActiveTab("app-chat");
    }
  }, [selectedDialogId, selectedThreadId, selectedChannelUuid]);

  // A `thread_id` deep link must not land a user without `email:read` on a hidden tab.
  const activeTab = tabState === "email" && !canReadEmail ? "telegram" : tabState;

  const parsedDialogId = selectedDialogId ? parseInt(selectedDialogId, 10) : null;

  // One topbar, as in the mock: inside a conversation the section's own header
  // (back arrow · name/subject · avatar) IS the topbar, so the tab bar hides.
  const inConversation = Boolean(
    selectedDialogId ||
    (canReadEmail && selectedThreadId) ||
    selectedChannelUuid ||
    isCreatingAppChat ||
    (canSendEmail && isComposingEmail) ||
    isAddingTelegramContact,
  );

  const triggerClassName =
    "h-8 min-w-0 flex-1 gap-1.5 rounded-[10px] border-0 text-sm font-medium text-label data-[state=active]:bg-surface data-[state=active]:font-semibold data-[state=active]:shadow-[0px_1px_8px_0px_rgba(137,134,134,0.25)]";

  return (
    <div className={cn("flex flex-col h-full", className)}>
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col flex-1 min-h-0">
        {/* Segmented tab bar (Figma 2858:53385): active tab = white pill with a
            soft shadow inside a card-toned track; inactive tabs carry the unread
            counter in a 20px white circle. */}
        <div
          className={cn(
            // Same height as the app topbar (h-[65px] incl. the border) so the
            // two bottom borders run as one line across the screen.
            "flex h-[65px] shrink-0 items-center gap-2 border-b border-line bg-surface px-4",
            inConversation && "hidden",
          )}
        >
          {/* Close (Figma 2875:67378) — only when the panel context can close us. */}
          {sidebar ? (
            <button
              type="button"
              onClick={() => sidebar.setOpen(false)}
              aria-label="Close chat panel"
              className="flex size-10 shrink-0 items-center justify-center rounded-[14px] border border-line bg-surface-card text-label"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
          <TabsList className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[14px] border border-line bg-surface-card p-1">
            <TabsTrigger value="telegram" className={triggerClassName}>
              Telegram
              <TabUnreadBadge count={telegramUnreadCount} />
            </TabsTrigger>
            {canReadEmail ? (
              <>
                <div className="h-4 w-px shrink-0 bg-line" aria-hidden />
                <TabsTrigger value="email" className={triggerClassName}>
                  Email chat
                  <TabUnreadBadge count={emailUnreadCount} />
                </TabsTrigger>
              </>
            ) : null}
            <div className="h-4 w-px shrink-0 bg-line" aria-hidden />
            <TabsTrigger value="app-chat" className={triggerClassName}>
              App chat
              <TabUnreadBadge count={appChatUnreadCount} />
            </TabsTrigger>
          </TabsList>
          {/* Add chat/contact (Figma 2875:67808, user-plus-01). Each tab opens
              its own "who do you want to talk to" screen. */}
          {activeTab === "email" && !canSendEmail ? null : (
            <button
              type="button"
              aria-label="Add chat or contact"
              onClick={() => {
                if (activeTab === "app-chat") {
                  updateUrlParams({ app_new_chat: "1", app_channel: null });
                  return;
                }
                if (activeTab === "email") {
                  updateUrlParams({ email_new: "1", thread_id: null });
                  return;
                }
                updateUrlParams({ telegram_new: "1", chat_id: null });
              }}
              className="flex size-10 shrink-0 items-center justify-center rounded-[14px] border border-line bg-surface-card text-label"
            >
              <IconUserPlus01 className="h-5 w-5" />
            </button>
          )}
        </div>

        <TabsContent value="telegram" className="flex-1 m-0 min-h-0 data-[state=inactive]:hidden">
          {isAddingTelegramContact ? (
            <TelegramNewContact
              onBack={() => updateUrlParams({ telegram_new: null })}
              onOpenChat={(entityId) =>
                updateUrlParams({ telegram_new: null, chat_id: String(entityId) })
              }
              className="h-full"
            />
          ) : (
            <TelegramSection
              selectedDialogId={parsedDialogId}
              onSelectDialog={(dialog) => updateUrlParams({ chat_id: String(dialog.id) })}
              onBack={() => updateUrlParams({ chat_id: null })}
              className="h-full"
            />
          )}
        </TabsContent>

        {canReadEmail ? (
          <TabsContent value="email" className="flex-1 m-0 min-h-0 data-[state=inactive]:hidden">
            {isComposingEmail && canSendEmail ? (
              <EmailNewChat
                grantUuid={selectedGrantUuid}
                onBack={() => updateUrlParams({ email_new: null })}
                className="h-full"
              />
            ) : (
              <EmailSection
                selectedThreadId={selectedThreadId}
                selectedGrantUuid={selectedGrantUuid}
                onSelectThread={(thread) => updateUrlParams({ thread_id: thread.id })}
                onSelectGrant={(uuid) => updateUrlParams({ grant_uuid: uuid })}
                onBack={() => updateUrlParams({ thread_id: null })}
                className="h-full"
              />
            )}
          </TabsContent>
        ) : null}

        <TabsContent value="app-chat" className="flex-1 m-0 min-h-0 data-[state=inactive]:hidden">
          <AppChatSection
            selectedChannelUuid={selectedChannelUuid}
            isCreating={isCreatingAppChat}
            onSelectChannel={(channel) =>
              updateUrlParams({ app_channel: channel.uuid, app_new_chat: null })
            }
            onBack={() => updateUrlParams({ app_channel: null })}
            onCloseCreate={() => updateUrlParams({ app_new_chat: null })}
            className="h-full"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
