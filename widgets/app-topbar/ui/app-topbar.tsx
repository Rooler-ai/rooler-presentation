"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { invalidateRefetchableQueries } from "@/shared/api/query-cache-mutators";

import FeedbackDialog, { useFeedbackDialog } from "@/widgets/feedback";
import { CommandPalette } from "@/widgets/command-palette";
import { CreateNewMenu } from "@/widgets/create-new-menu";
import { CyberDefenseLink } from "./cyber-defense-link";
import { ChatSidebarTrigger } from "@/widgets/chat";
import NotificationsComponent from "@/widgets/notifications";
import ThemeToggle from "@/shared/ui/theme-toggle";
import { Button } from "@/shared/ui/components/button";
import { Separator } from "@/shared/ui/components/separator";
import { useSidebar } from "@/shared/ui/components/sidebar";
import { IconLayoutLeft, IconRefreshCw } from "@/shared/ui/icons";
import { useEmailThreadsUnreadCount } from "@/features/email";
import { useTelegramDialogsUnreadCount } from "@/features/telegram";
import { PERMISSIONS, useCan } from "@/shared/rbac";

export function AppTopbar() {
  const feedbackDialog = useFeedbackDialog();
  const queryClient = useQueryClient();
  const { toggleSidebar, state, isMobile } = useSidebar();
  // Expanded, the collapse toggle lives inside the sidebar's brand row (Figma 53:2409).
  // Collapsed (or on mobile, where the rail's own toggle is unreachable), it surfaces here.
  const showSidebarTrigger = state === "collapsed" || isMobile;
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await invalidateRefetchableQueries(queryClient);
    } finally {
      setIsRefreshing(false);
    }
  };

  const telegramUnreadCount = useTelegramDialogsUnreadCount();
  const emailUnreadCount = useEmailThreadsUnreadCount();
  // Mailbox unread only counts for `email:read` users — the rest have no mailbox UI.
  const canReadEmail = useCan(PERMISSIONS.EMAIL_READ);
  const totalUnreadCount = telegramUnreadCount + (canReadEmail ? emailUnreadCount : 0);

  return (
    <header className="flex h-[65px] shrink-0 items-center justify-between gap-4 border-b border-line bg-surface-secondary px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-2 md:gap-3">
        {/* Collapsed only: a tab flush to the left edge, attached to the rail (Figma 85:4369) —
            negative margin cancels the header padding so it sits against the sidebar seam. */}
        {showSidebarTrigger && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Toggle sidebar"
            className="-ml-4 flex h-10 shrink-0 items-center justify-center rounded-r-[12px] border border-l-0 border-line bg-surface px-2 text-label transition-colors hover:bg-accent/50 md:-ml-6"
          >
            <IconLayoutLeft className="size-5" />
          </button>
        )}

        <CommandPalette onReportBug={() => feedbackDialog.openDialog()} />
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {/* Figma 2858:50172 — first in the right cluster, ahead of refresh. */}
        <CreateNewMenu />
        {/* Cyber defense sits right after Create new, drawn like it. */}
        <CyberDefenseLink />

        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-10 cursor-pointer rounded-[14px] border-line bg-surface text-label shadow-none"
          disabled={isRefreshing}
          onClick={() => void handleRefresh()}
          aria-label="Refresh data"
        >
          <IconRefreshCw className={isRefreshing ? "size-5 animate-spin" : "size-5"} />
        </Button>

        <div className="flex h-10 items-center rounded-[14px] border border-line bg-surface px-1">
          <ChatSidebarTrigger showBadge badgeCount={totalUnreadCount} />
          <Separator orientation="vertical" className="bg-line data-[orientation=vertical]:h-6" />
          <ThemeToggle />
          <Separator orientation="vertical" className="bg-line data-[orientation=vertical]:h-6" />
          <NotificationsComponent />
        </div>
      </div>

      <FeedbackDialog open={feedbackDialog.open} onOpenChange={feedbackDialog.setOpen} />
    </header>
  );
}
