"use client";

import React, { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { AppSidebar } from "@/widgets/app-sidebar";
import { AppTopbar } from "@/widgets/app-topbar";
import { SidebarInset, SidebarProvider } from "@/shared/ui/components/sidebar";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { ChatSidebarProvider, ChatInterface } from "@/widgets/chat";
import { usePathname } from "next/navigation";
import { cn } from "@/shared/lib/cn";
import {
  DeepAgentProvider,
  DeepAgentInterface,
  isAssistantPagePath,
} from "@/widgets/deep-agent-chat";
import { CreateLoadHotkey } from "@/widgets/create-load-page";
import { AnnouncementHost } from "@/features/announcements";
import { SupportChatPanel } from "@/features/support-chat";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { reportError } from "@/shared/lib";
import { useFeature } from "@/shared/feature-access";
import { useOrg } from "@/shared/tenancy";
import { resetTenantScopedLegacyStores } from "../lib/reset-tenant-scoped-stores";
import { isOrganizationIndependentKey } from "../lib/selection-independent-keys";
import { CompanySelectionSync } from "./company-selection-sync";
import { ExclusiveRightPanels } from "./exclusive-right-panels";

export function TenantShell({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const orgUuid = useOrg().uuid;
  // The AI chat page runs edge to edge (its thread, bar and history panel meet the topbar).
  const edgeToEdge = isAssistantPagePath(usePathname());
  // The AI chat's side panel and its launcher ride the same flag as the page.
  const aiChatEnabled = useFeature("ui-ai-chat-web") === true;
  const canChat = useCan(PERMISSIONS.AI_CHAT);
  // The launcher floats bottom-right (bottom-6 + 44px = 68px up): pages get 72px under their
  // last row so it never sits over a row's edit / remove buttons at the end of a page.
  const launcherShown = aiChatEnabled && canChat && !edgeToEdge;
  const prevOrgUuidRef = useRef<string | null>(null);

  /**
   * ADR 0004 (amended by ADR 0007 §7): the ORGANIZATION changing under a
   * mounted shell clears TanStack + legacy Zustand caches once — the backstop
   * behind the switcher's own `clearClientSession()`. Only the person's keys
   * (`selection-independent-keys.ts`) survive; `/auth/me/context` is refetched
   * because its organization, role and companies differ. A company-selection
   * change (`?company=`) resets nothing — scoped queries re-key on the scope
   * key and the previous selection's rows stay cached for `gcTime`.
   */
  useEffect(() => {
    if (!orgUuid) return;

    const isOrgSwitch = Boolean(prevOrgUuidRef.current) && prevOrgUuidRef.current !== orgUuid;

    if (isOrgSwitch) {
      queryClient.removeQueries({
        predicate: (q) => !isOrganizationIndependentKey(q.queryKey),
      });
      // The dynamic import()s inside can reject (chunk load after a deploy);
      // tag it instead of leaving it to onunhandledrejection (F055).
      resetTenantScopedLegacyStores().catch((error) =>
        reportError(error, { tags: { flow: "tenant-switch" } }),
      );
    }

    prevOrgUuidRef.current = orgUuid;
  }, [orgUuid, queryClient]);

  return (
    <SidebarProvider>
      {/* Keeps `?company=` canonical and accessible, and remembers it (renders nothing). */}
      <CompanySelectionSync />
      {/*
        Each shell widget gets its own boundary so a render crash in the
        sidebar, topbar or chat rail is reported as that widget and leaves the
        page usable, instead of unmounting the whole shell through the root
        boundary (F022). The fallbacks keep the widget's footprint (the
        sidebar's `--sidebar-width` gap, the topbar's 65px) so the page does
        not reflow under the hole.
      */}
      <ReportingBoundary
        name="app-sidebar"
        variant="compact"
        fallbackClassName="hidden h-svh w-(--sidebar-width) shrink-0 rounded-none border-0 border-r bg-sidebar md:flex"
      >
        <AppSidebar />
      </ReportingBoundary>
      {/*
        DeepAgentInterface renders its own bottom-right floating launcher
        (no separate trigger elsewhere), so DeepAgentProvider only needs to
        wrap it — but it's still mounted here at the top, not deeper inside
        SidebarInset, so a future consumer can reach the same context without
        re-plumbing. Always mounts (cheap — local state only, no network
        calls); <DeepAgentInterface /> itself is behind the ui-ai-chat-web
        flag and the ai:chat permission below. Its hotkey (⌘I / Ctrl+I) is on
        only with that flag: without the chat on screen the chord would flip a
        panel nothing shows and take ⌘I from the page.
      */}
      <DeepAgentProvider enableShortcut={aiChatEnabled}>
        <ChatSidebarProvider>
          {/*
            `h-svh` pins the shell to the viewport. Stock `SidebarInset` only sets
            `min-h-svh`, so the shell grew with its content and the document body
            became the scroller — which scrolled the topbar out of view and left
            every `min-h-0 flex-1` chain below unbounded (nothing to shrink into,
            so inner scroll areas never engaged).
          */}
          <SidebarInset className="h-svh overflow-hidden">
            <ReportingBoundary
              name="app-topbar"
              variant="compact"
              fallbackClassName="h-[65px] shrink-0 rounded-none border-0 border-b bg-surface-secondary px-4 md:px-6"
            >
              <AppTopbar />
            </ReportingBoundary>

            {/*
              The scroller moves here from the body, so the topbar stays put.
              Pages built on `min-h-0 flex-1` now get a bounded height and scroll
              their own panes; pages without it still scroll as a whole, just in
              this element instead of the body.
            */}
            <div
              className={cn(
                "flex min-h-0 flex-1 flex-col overflow-y-auto",
                !edgeToEdge && "px-4 py-4 md:px-6 lg:px-8 lg:py-6",
                launcherShown && "pb-18 lg:pb-18",
              )}
            >
              {children}
            </div>
          </SidebarInset>
          {/*
            The chat rail has no fixed footprint (it is a toggled panel), so
            its fallback floats bottom-right as a small notice rather than
            reserving the rail's width.
          */}
          <ReportingBoundary
            name="chat"
            variant="compact"
            fallbackClassName="fixed right-4 bottom-4 z-40 shadow-sm"
          >
            <ChatInterface />
          </ReportingBoundary>
          <CreateLoadHotkey />
          {/* BAC-523: a floating container over the page — nothing to keep in place when it fails. */}
          <ReportingBoundary name="announcement" fallback={null}>
            <AnnouncementHost />
          </ReportingBoundary>
          {/* Opened from Help & Feedback › Support; a floating panel, so nothing to keep in place on a crash. */}
          <ReportingBoundary name="support-chat" fallback={null}>
            <SupportChatPanel />
          </ReportingBoundary>
          {/* Inside both providers: it closes whichever right-hand panel another opens over.
              Not behind the AI chat's flag — the support chat and messaging share that
              edge for everyone. */}
          <ExclusiveRightPanels />
          {aiChatEnabled ? (
            <Can permission={PERMISSIONS.AI_CHAT}>
              {/* A floating launcher: nothing to keep in place, so the fallback is empty. */}
              <ReportingBoundary name="deep-agent" fallback={null}>
                <DeepAgentInterface />
              </ReportingBoundary>
            </Can>
          ) : null}
        </ChatSidebarProvider>
      </DeepAgentProvider>
    </SidebarProvider>
  );
}
