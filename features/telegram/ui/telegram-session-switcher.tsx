"use client";

import * as React from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Button } from "@/shared/ui/components/button";
import { RiExpandUpDownLine, RiAddLine } from "@remixicon/react";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import {
  useTelegramSessions,
  useActiveTelegramSession,
  useTelegramAuthActions,
} from "../hooks/use-telegram-auth";

interface TelegramSessionSwitcherProps {
  onAddNewSession?: () => void;
}

export function TelegramSessionSwitcher({ onAddNewSession }: TelegramSessionSwitcherProps) {
  const sessions = useTelegramSessions();
  const activeSession = useActiveTelegramSession();
  const { activateSession } = useTelegramAuthActions();
  const [isSwitching, setIsSwitching] = React.useState(false);

  const handleSwitchSession = async (sessionUuid: string) => {
    if (sessionUuid === activeSession?.uuid || isSwitching) return;

    setIsSwitching(true);
    try {
      await activateSession(sessionUuid);
    } catch (error) {
      // HTTP failures are already reported by the interceptor (no-op here); this
      // is the only report for a store throw (F054).
      logger.captureException(error, { source: "telegram-session-switcher/activate" });
      showApiErrorToast(error, "Could not switch the Telegram session.");
    } finally {
      setIsSwitching(false);
    }
  };

  if (!sessions.length) return null;

  // Get display name for a session
  const getSessionName = (session: typeof activeSession) => {
    if (!session) return "Select Session";

    if (session.first_name) {
      return `${session.first_name}${session.last_name ? " " + session.last_name : ""}`;
    }
    if (session.username) {
      return `@${session.username}`;
    }
    return session.phone_number || "Telegram Session";
  };

  // Get initials for avatar
  const getInitials = (session: typeof activeSession) => {
    if (!session) return "TG";

    if (session.first_name) {
      const first = session.first_name[0];
      const last = session.last_name?.[0] || "";
      return (first + last).toUpperCase();
    }
    if (session.username?.[0]) {
      return session.username[0].toUpperCase();
    }
    return "TG";
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-2 px-3 min-w-[160px] data-[state=open]:bg-accent"
          disabled={isSwitching}
        >
          <Avatar className="h-5 w-5 shrink-0">
            <AvatarImage src={activeSession?.avatar_url || undefined} />
            <AvatarFallback className="text-xs bg-primary/10 text-primary">
              {getInitials(activeSession)}
            </AvatarFallback>
          </Avatar>
          <span className="flex-1 truncate text-xs font-medium text-left">
            {getSessionName(activeSession)}
          </span>
          <RiExpandUpDownLine
            className="shrink-0 text-muted-foreground/60"
            size={14}
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-[200px]" align="end" side="bottom" sideOffset={4}>
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Telegram Sessions
        </DropdownMenuLabel>
        {sessions.map((session) => (
          <DropdownMenuItem
            key={session.uuid}
            onClick={() => handleSwitchSession(session.uuid)}
            className="gap-2 p-2"
            disabled={session.uuid === activeSession?.uuid || isSwitching}
          >
            <Avatar className="h-6 w-6">
              <AvatarImage src={session.avatar_url || undefined} />
              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                {getInitials(session)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{getSessionName(session)}</p>
              {(session.phone_number || !session.is_active) && (
                <p className="text-xs text-muted-foreground truncate">
                  {session.is_active ? session.phone_number : "Disconnected — click to reconnect"}
                </p>
              )}
            </div>
            {session.uuid === activeSession?.uuid && (
              <div className="ml-auto h-2 w-2 rounded-full bg-primary" />
            )}
          </DropdownMenuItem>
        ))}
        {onAddNewSession && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onAddNewSession} className="gap-2 p-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-muted">
                <RiAddLine size={14} />
              </div>
              <span className="text-sm">Add New Session</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
