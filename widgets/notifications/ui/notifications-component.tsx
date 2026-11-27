"use client";

import { useEffect, useState } from "react";
import { Inbox, Notifications } from "@novu/react";

import { logger } from "@/shared/lib";
import { useScopedRouter } from "@/shared/ui";
import { IconBell } from "@/shared/ui/icons";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";

import { useNotifications, useNotificationUnreadCount } from "../hooks";
import { notificationRoute } from "../model/notification-route";

function NotificationBell({
  open,
  onOpenChange,
  onNavigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (path: string) => void;
}) {
  const unreadCount = useNotificationUnreadCount();

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="relative cursor-pointer text-label hover:bg-transparent hover:text-label"
          aria-label="Open notifications"
        >
          <IconBell className="size-5" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full px-1 font-mono text-[10px] tabular-nums">
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 h-[600px] p-0 overflow-hidden" style={{ zIndex: 9999 }}>
        <Notifications
          // A load task notification carries ids, not a URL; it opens the task.
          onNotificationClick={(notification) => {
            const route = notificationRoute(notification);
            if (route) onNavigate(route);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/**
 * The identifier is build-time config, not per-user state — one message per
 * page load is the whole signal; a second would only be the same deploy again.
 */
let missingIdentifierReported = false;

export default function NotificationsComponent() {
  const { isReady, subscriberId, applicationIdentifier, appearance } = useNotifications();
  const identifierMissing = applicationIdentifier === "";
  // Scoped: an app-relative route gets the organization and the selection; a
  // step's own redirect URL (absolute or external) passes through as given.
  const router = useScopedRouter();
  const [open, setOpen] = useState(false);
  const navigate = (path: string) => {
    setOpen(false);
    router.push(path);
  };

  useEffect(() => {
    if (!isReady || !identifierMissing || missingIdentifierReported) return;
    missingIdentifierReported = true;
    logger.captureMessage("Novu applicationIdentifier is empty — notifications bell not mounted", {
      source: "notifications",
    });
  }, [isReady, identifierMissing]);

  // Without an identifier `<Inbox>` cannot connect and every render fails
  // upstream inside Novu (F111) — better no bell than a bell that throws.
  if (!isReady || !subscriberId || identifierMissing) {
    return null;
  }

  return (
    <Inbox
      applicationIdentifier={applicationIdentifier}
      subscriberId={subscriberId}
      appearance={appearance}
      // A step's redirect URL goes through the app router — Novu's own fallback
      // only rewrites the address bar, and the page never follows it.
      routerPush={navigate}
    >
      <NotificationBell open={open} onOpenChange={setOpen} onNavigate={navigate} />
    </Inbox>
  );
}
