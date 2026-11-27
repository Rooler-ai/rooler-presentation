"use client";

import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  RiFlag2Fill,
  RiMailLine,
  RiPushpin2Fill,
  RiReplyAllFill,
  RiTelegramLine,
} from "@remixicon/react";

import {
  StackedCards,
  type StackedNotification as StackedCardNotification,
} from "./ui/stacked-cards";
import { TelegramUnreadIndicator } from "@/features/telegram";
import {
  useDeleteEmailAttribute,
  useEmailAttributesList,
  useEmailAttributesQuery,
} from "@/entities/email";
import {
  useDeleteTelegramAttribute,
  useTelegramAttributesList,
  useTelegramAttributesQuery,
} from "@/entities/telegram-attribute";
import { logger } from "@/shared/lib/logger";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

type Position = "left" | "center" | "right";

type NotificationType = "email" | "telegram";

interface StackedNotification extends StackedCardNotification {
  type: NotificationType;
  entityId: string;
}

interface CardGroup {
  id: Position;
  icon: React.ReactNode;
  notifications: StackedNotification[];
}

const getFlexiblePosition = (index: number, total: number): Position => {
  if (total === 1) return "center";
  if (total === 2) return index === 0 ? "left" : "right";
  if (index === 0) return "left";
  if (index === 1) return "center";
  return "right";
};

/**
 * Composes email (reply_later, set_aside) and telegram (pinned) workflow
 * notifications into the 3-column stacked cards rail shown on the dispatcher
 * screen. Click navigates the `ChatInterface` via URL params; delete forwards
 * to the respective store.
 *
 * Owns no business logic — reads from `email-attributes` / `telegram-attributes`
 * stores (legacy, to move into `features/email` + `features/telegram` later;
 * see REFACTOR_PLAN 2.12h / 3.9 / 3.10).
 */
export const StackedCardsNotifications = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const emailAttributes = useEmailAttributesList();
  const telegramAttributes = useTelegramAttributesList();
  const { mutateAsync: deleteEmailAttribute } = useDeleteEmailAttribute();
  const { mutateAsync: deleteTelegramAttribute } = useDeleteTelegramAttribute();
  // This passive widget hydrates the tracked-thread list itself, as it always
  // has — the same cache entry the email bootstrap fills.
  useEmailAttributesQuery();
  // This passive widget hydrates the Telegram links itself, as it always has —
  // the same cache entry `TelegramProvider` fills, so the two share one request.
  useTelegramAttributesQuery();

  const cardGroups: CardGroup[] = useMemo(() => {
    const replyLaterEmails: StackedNotification[] = emailAttributes
      .filter((attr) => attr.workflow_status === "reply_later")
      .map((attr) => ({
        id: `email-${attr.uuid}`,
        subject: attr.display_subject,
        description: attr.snippet || "No preview",
        avatar: (
          <div className="relative">
            <div className="bg-blue-500 flex h-5 w-5 items-center justify-center rounded-full text-[8px] text-white lg:h-6 lg:w-6 lg:text-[10px]">
              <RiMailLine size={12} />
            </div>
            {attr.is_unread && attr.unread_count > 0 ? (
              <div className="ring-background absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-red-500 ring-2" />
            ) : null}
          </div>
        ),
        type: "email",
        entityId: attr.uuid,
        threadId: attr.nylas_thread_id,
        isUnread: attr.is_unread,
        unreadCount: attr.unread_count,
      }));

    const setAsideEmails: StackedNotification[] = emailAttributes
      .filter((attr) => attr.workflow_status === "set_aside")
      .map((attr) => ({
        id: `email-${attr.uuid}`,
        subject: attr.display_subject,
        description: attr.snippet || "No preview",
        avatar: (
          <div className="relative">
            <div className="bg-amber-500 flex h-5 w-5 items-center justify-center rounded-full text-[8px] text-white lg:h-6 lg:w-6 lg:text-[10px]">
              <RiMailLine size={12} />
            </div>
            {attr.is_unread && attr.unread_count > 0 ? (
              <div className="ring-background absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-red-500 ring-2" />
            ) : null}
          </div>
        ),
        type: "email",
        entityId: attr.uuid,
        threadId: attr.nylas_thread_id,
        isUnread: attr.is_unread,
        unreadCount: attr.unread_count,
      }));

    const pinnedTelegrams: StackedNotification[] = telegramAttributes
      .filter((attr) => attr.workflow_status === "pinned")
      .map((attr) => ({
        id: `telegram-${attr.uuid}`,
        subject: attr.display_name,
        description: attr.message_snippet || "No messages",
        avatar: (
          <div className="relative">
            {attr.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- telegram avatars are arbitrary external URLs; configuring `next/image` remote patterns is deferred (see REFACTOR_PLAN 2.12h).
              <img
                src={attr.avatar_url}
                alt={attr.display_name}
                className="h-5 w-5 rounded-full object-cover lg:h-6 lg:w-6"
              />
            ) : (
              <div className="bg-sky-500 flex h-5 w-5 items-center justify-center rounded-full text-[8px] text-white lg:h-6 lg:w-6 lg:text-[10px]">
                <RiTelegramLine size={12} />
              </div>
            )}
            <TelegramUnreadIndicator entityIds={[parseInt(attr.entity_id)]} />
          </div>
        ),
        type: "telegram",
        entityId: attr.uuid,
        telegramEntityId: attr.entity_id,
      }));

    return [
      {
        id: "left",
        icon: <RiReplyAllFill className="h-4 w-4 lg:h-5 lg:w-5" />,
        notifications: replyLaterEmails,
      },
      {
        id: "center",
        icon: <RiFlag2Fill className="h-4 w-4 lg:h-5 lg:w-5" />,
        notifications: setAsideEmails,
      },
      {
        id: "right",
        icon: <RiPushpin2Fill className="h-4 w-4 lg:h-5 lg:w-5" />,
        notifications: pinnedTelegrams,
      },
    ];
  }, [emailAttributes, telegramAttributes]);

  const activeCardGroups = cardGroups.filter((group) => group.notifications.length > 0);
  const cardCount = activeCardGroups.length;

  const handleNotificationClick = (notification: StackedCardNotification) => {
    const params = new URLSearchParams(searchParams.toString());

    if (notification.type === "email" && notification.threadId) {
      params.set("chat_mode", "email");
      params.set("thread_id", notification.threadId);
      const emailAttr = emailAttributes.find(
        (attr) => attr.nylas_thread_id === notification.threadId,
      );
      if (emailAttr?.grant?.uuid) {
        params.set("grant_uuid", emailAttr.grant.uuid);
      }
      params.delete("chat_id");
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
      return;
    }

    if (notification.type === "telegram" && notification.telegramEntityId) {
      params.set("chat_mode", "telegram");
      params.set("chat_id", notification.telegramEntityId);
      params.delete("thread_id");
      params.delete("grant_uuid");
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    }
  };

  const handleNotificationDelete = async (notification: StackedCardNotification) => {
    if (!notification.entityId) return;
    try {
      if (notification.type === "email") {
        await deleteEmailAttribute(notification.entityId);
        return;
      }
      if (notification.type === "telegram") {
        await deleteTelegramAttribute(notification.entityId);
      }
    } catch (error) {
      // The card stays: tell the user the dismiss did not land.
      logger.captureException(error, { source: "stacked-cards/delete-attribute" });
      showApiErrorToast(error, "Could not dismiss the notification.");
    }
  };

  if (activeCardGroups.length === 0) return null;

  return (
    <div className="pointer-events-none absolute bottom-32 left-0 right-0 z-10 hidden items-end justify-center gap-2 lg:flex lg:gap-4">
      {activeCardGroups.map((group, index) => (
        <div key={group.id} className="pointer-events-auto">
          <StackedCards
            position={getFlexiblePosition(index, cardCount)}
            icon={group.icon}
            notifications={group.notifications}
            onNotificationClick={handleNotificationClick}
            onDelete={handleNotificationDelete}
          />
        </div>
      ))}
    </div>
  );
};
