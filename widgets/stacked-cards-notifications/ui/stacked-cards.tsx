"use client";

import type { ReactNode } from "react";
import { CardStack } from "@/shared/ui/components/card-stack";

export interface StackedNotification {
  id: string | number;
  subject: string;
  description: string;
  avatar?: ReactNode;
  type?: "email" | "telegram";
  entityId?: string;
  threadId?: string;
  telegramEntityId?: string;
  onClick?: () => void;
}

interface StackedCardsProps {
  notifications: StackedNotification[];
  icon?: ReactNode;
  position?: "left" | "center" | "right";
  onNotificationClick?: (notification: StackedNotification) => void;
  onDelete?: (notification: StackedNotification) => void;
}

export function StackedCards({
  notifications,
  icon,
  position = "center",
  onNotificationClick,
  onDelete,
}: StackedCardsProps) {
  if (notifications.length === 0) return null;

  const cards = notifications.map((notification) => ({
    id: notification.id,
    name: notification.subject,
    designation: notification.description,
    notification,
    content: (
      <div
        className="flex items-center gap-2 sm:gap-3 w-full cursor-pointer"
        onClick={() => {
          notification.onClick?.();
          onNotificationClick?.(notification);
        }}
      >
        {notification.avatar && (
          <div className="flex-shrink-0">{notification.avatar}</div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-medium text-xs sm:text-sm truncate">
            {notification.subject}
          </p>
          <p className="text-xs text-muted-foreground truncate">
            {notification.description}
          </p>
        </div>
      </div>
    ),
  }));

  const positionClasses = {
    left: "justify-start",
    center: "justify-center",
    right: "justify-end",
  };

  return (
    <div
      className={`flex items-end gap-1 lg:gap-2 ${positionClasses[position]} px-1 lg:px-2`}
    >
      {icon && (
        <div className="flex-shrink-0 mb-2 opacity-60">{icon}</div>
      )}
      <CardStack
        items={cards}
        offset={3}
        scaleFactor={0.02}
        onDelete={(n) => {
          if (n) onDelete?.(n);
        }}
      />
    </div>
  );
}
