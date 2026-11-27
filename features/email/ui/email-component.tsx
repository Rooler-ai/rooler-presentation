"use client";

import React, { useState, useRef, useEffect } from "react";
import { EmailMessageRow } from "./email-message-row";
import { EmailComposer } from "./email-composer";
import { Button } from "@/shared/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";

import { Settings } from "lucide-react";
import { toast } from "sonner";
import { httpStatusOf, logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { type Editor } from "@/shared/ui/components/kibo-ui/editor";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import EmailNoThreads from "./email-no-threads";
import EmailLoadingMessages from "./email-loading-messages";
import EmailThreadList from "./email-thread-list";
import { EmailGrantSwitcher } from "./email-grant-switcher";
import { EmailAttributeSwitcher } from "./email-attribute-switcher";
import { EmailExpiredGrant } from "./email-expired-grant";
import Image from "next/image";
import { useScopedRouter } from "@/shared/ui";
import { tenantSettingsPath } from "@/shared/lib/tenant-settings-path";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { isGrantStale, useEmailGrantsQuery } from "@/entities/email";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  markEmailAttributeRead,
  readEmailAttributes,
  useDeleteEmailAttribute,
  useEmailAttributesList,
} from "@/entities/email";
import type { EmailAttribute } from "@/entities/email";
import { useEmailThreadsStore } from "@/entities/email";
import { markEmailThreadAsRead } from "@/features/email/lib/mark-as-read";
import { InfoIcon } from "lucide-react";
import { mapApiMessagesToThreadEmails, type ThreadEmailViewModel } from "../model/thread-messages";
import { useEmailThreadMessagesQuery } from "../hooks/use-email-thread-messages-query";

type Email = ThreadEmailViewModel;

interface EmailComponentProps {
  children: React.ReactNode;
  grantUuid?: string; // When provided, use this grant to load thread
  threadId?: string; // When provided, load this specific thread
  loadUuid?: string; // Load UUID for associating email threads
}

interface EmailComponentInnerProps extends EmailComponentProps {
  /**
   * Mount the email popover already in the open state. Set by the lazy outer
   * shell on the first user click so the popover appears in the same gesture
   * that mounted the heavy component.
   */
  defaultOpen?: boolean;
}

/**
 * Lazy outer shell. Rows in live-board render this for every dispatch; before
 * the user clicks the trigger we keep the cell at near-zero cost (no Zustand
 * subscriptions, no useEffect lifecycles, no useEmailThreadMessagesQuery setup)
 * by NOT mounting `EmailComponentInner`. Mounting happens on the first click;
 * the inner reads `defaultOpen` so the popover opens in the same gesture.
 */
export default function EmailComponent(props: EmailComponentProps) {
  const [mounted, setMounted] = useState(false);
  // Every mailbox route needs `email:read` — without it the trigger opens nothing.
  const canReadEmail = useCan(PERMISSIONS.EMAIL_READ);
  if (!canReadEmail) return <>{props.children}</>;
  if (!mounted) {
    return (
      <div onClick={() => setMounted(true)} style={{ display: "contents" }}>
        {props.children}
      </div>
    );
  }
  return <EmailComponentInner {...props} defaultOpen />;
}

function EmailComponentInner({
  children,
  grantUuid,
  threadId,
  loadUuid,
  defaultOpen = false,
}: EmailComponentInnerProps) {
  const router = useScopedRouter();
  // Replying and marking read change mail at the provider — `email:send`.
  const canSendEmail = useCan(PERMISSIONS.EMAIL_SEND);

  // Connected accounts, fetched here rather than read from the bootstrap's
  // cache — that read never fetches, so an unloaded, failed or collected cache
  // made a connected account look disconnected.
  const grantsQuery = useEmailGrantsQuery();
  const grants = React.useMemo(() => grantsQuery.data ?? [], [grantsQuery.data]);
  const hasConnectedEmail = grants.length > 0;

  // Filter out mailboxes that need reconnecting
  const activeGrants = grants.filter((g) => !isGrantStale(g));
  const hasActiveGrants = activeGrants.length > 0;

  // Get email attributes store actions (use getState() to avoid subscriptions that cause re-renders)
  const { mutateAsync: deleteAttribute } = useDeleteEmailAttribute();
  const markAttributeAsRead = markEmailAttributeRead;
  const allEmailAttributes = useEmailAttributesList();

  // Get email threads store actions
  const markThreadAsRead = useEmailThreadsStore((state) => state.markThreadAsRead);

  const [isOpen, setIsOpen] = useState(defaultOpen);

  // Track if we've already auto-selected a thread to avoid re-selecting on store updates
  const hasAutoSelectedRef = useRef(false);

  // Derive email attributes for the current load
  const emailAttributes = React.useMemo(() => {
    if (!loadUuid) return [];
    return allEmailAttributes.filter((attr) => attr.load?.uuid === loadUuid);
  }, [allEmailAttributes, loadUuid]);

  const hasEmailAttributes = emailAttributes.length > 0;

  const [selectedGrantUuid, setSelectedGrantUuid] = useState(grantUuid);
  const [selectedThreadId, setSelectedThreadId] = useState(threadId);
  const [showThreadList, setShowThreadList] = useState(false);
  const [replyingTo, setReplyingTo] = useState<Email | null>(null);

  const messagesQuery = useEmailThreadMessagesQuery({
    grantUuid: selectedGrantUuid,
    threadId: selectedThreadId,
    enabled: isOpen && Boolean(selectedGrantUuid && selectedThreadId),
  });

  const emails = React.useMemo(() => {
    if (!selectedThreadId || !selectedGrantUuid) return [];
    if (!messagesQuery.data?.messages) return [];
    return mapApiMessagesToThreadEmails(messagesQuery.data.messages);
  }, [selectedThreadId, selectedGrantUuid, messagesQuery.data]);

  // "Replying to" is a message of the thread it was picked in; after a switch
  // to another thread it is not one of `emails` any more and is ignored.
  const activeReplyingTo =
    replyingTo && emails.some((email) => email.id === replyingTo.id) ? replyingTo : null;

  // Check if the selected grant needs reconnecting
  const selectedGrant = grants.find((g) => g.uuid === selectedGrantUuid);
  const isSelectedGrantExpired = selectedGrant ? isGrantStale(selectedGrant) : false;
  // The mailbox the expired screen offers to reconnect: the selected one, or
  // the first stale one when nothing usable is left to select.
  const staleGrant = isSelectedGrantExpired ? selectedGrant : grants.find(isGrantStale);

  // Auto-switch to an active grant if the selected one expires
  useEffect(() => {
    if (isSelectedGrantExpired && activeGrants.length > 0) {
      // Switch to the first active grant
      setSelectedGrantUuid(activeGrants[0]?.uuid);
    }
  }, [isSelectedGrantExpired, activeGrants]);

  // Auto-select thread when component opens (ONLY on open, not on store updates)
  useEffect(() => {
    if (isOpen && loadUuid) {
      // ONLY auto-select thread on FIRST open (when we haven't auto-selected yet)
      // This prevents re-selection when store updates (e.g., when marking as read)
      if (emailAttributes.length > 0 && !hasAutoSelectedRef.current && !selectedThreadId) {
        const firstAttr = emailAttributes[0];
        if (firstAttr?.grant?.uuid) {
          hasAutoSelectedRef.current = true; // Mark as auto-selected
          setSelectedThreadId(firstAttr.nylas_thread_id);
          setSelectedGrantUuid(firstAttr.grant.uuid);
        }
      }
    }

    // Reset auto-select flag when popover closes
    if (!isOpen) {
      hasAutoSelectedRef.current = false;
    }
  }, [isOpen, loadUuid, emailAttributes, selectedThreadId]); // Added emailAttributes dependency

  // Update selected grant when prop changes
  useEffect(() => {
    if (grantUuid) {
      setSelectedGrantUuid(grantUuid);
    }
  }, [grantUuid]);

  // Update selected thread when prop changes
  useEffect(() => {
    if (threadId) {
      setSelectedThreadId(threadId);
    }
  }, [threadId]);

  useEffect(() => {
    if (!messagesQuery.isSuccess || !selectedThreadId || !selectedGrantUuid) return;
    if (!messagesQuery.data?.messages?.length) return;

    const attribute =
      readEmailAttributes().attributes.find((a) => a.nylas_thread_id === selectedThreadId) ?? null;
    const thread = useEmailThreadsStore.getState().getThread(selectedThreadId);
    const isUnread = attribute?.is_unread || thread?.unread;

    if (isUnread && canSendEmail) {
      markThreadAsRead(selectedThreadId);
      markAttributeAsRead(selectedThreadId);
      markEmailThreadAsRead({
        grant_uuid: selectedGrantUuid,
        thread_id: selectedThreadId,
      });
    }
  }, [
    messagesQuery.isSuccess,
    messagesQuery.dataUpdatedAt,
    messagesQuery.data?.messages?.length,
    selectedThreadId,
    selectedGrantUuid,
    markThreadAsRead,
    markAttributeAsRead,
    canSendEmail,
  ]);

  useEffect(() => {
    if (!messagesQuery.isError) return;
    // The QueryCache already reported the failure — only decide what the user sees.
    showApiErrorToast(messagesQuery.error, "Could not load the email messages.");
  }, [messagesQuery.isError, messagesQuery.error]);

  const handleOpenEmail = () => {
    setIsOpen(true);
  };
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  // A row's verdict sheet / link confirm portals outside the popover — keep it open meanwhile.
  const [rowOverlayOpen, setRowOverlayOpen] = useState(false);
  const keepOpen = contextMenuOpen || rowOverlayOpen;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  // Lifted so the message list's Reply action can focus the composer's editor
  const editorRef = useRef<Editor | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [isOpen, emails]);

  // NOTE: HTML rendering with quoted content cleanup is now handled by EmailContentRenderer component

  // Reply to an email: set reply target and focus the composer editor
  const handleReply = (email: Email) => {
    setReplyingTo(email);
    if (editorRef.current) {
      editorRef.current.commands.focus();
      setTimeout(() => {
        const editorElement = document.querySelector(".ProseMirror");
        editorElement?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 100);
    }
  };

  // Handle dynamic height for popover to prevent it from going off-screen
  const handleContentHeight = React.useCallback((el: HTMLDivElement | null) => {
    if (el) {
      const rect = el.getBoundingClientRect();
      const popoverSide = el.getAttribute("data-side");
      const padding = 20; // Padding from viewport edges

      let maxHeight: number;

      if (popoverSide === "top") {
        // Popover opens upward - available height is from top of viewport to bottom of popover
        maxHeight = rect.bottom - padding;
      } else {
        // Popover opens downward - available height is from top of popover to bottom of viewport
        maxHeight = window.innerHeight - rect.top - padding;
      }

      // Only constrain if the popover would overflow
      if (maxHeight < rect.height && maxHeight > 200) {
        el.style.maxHeight = `${maxHeight}px`;
        el.style.overflow = "hidden"; // Hidden as we have internal scroll areas
      }
    }
  }, []);

  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen} modal={false}>
        <PopoverTrigger asChild>
          <div onClick={handleOpenEmail}>{children}</div>
        </PopoverTrigger>
        <PopoverContent
          ref={handleContentHeight}
          className="w-[600px] h-[600px] p-0 flex flex-col"
          align="end"
          side="top"
          sideOffset={4}
          collisionPadding={16}
          onPointerDownOutside={(e) => {
            // Don't close if context menu is open or being opened
            if (keepOpen) {
              e.preventDefault();
            }
          }}
          onInteractOutside={(e) => {
            // Don't close if context menu is open
            if (keepOpen) {
              e.preventDefault();
            }
          }}
        >
          {!hasConnectedEmail && (grantsQuery.isPending || grantsQuery.isFetching) ? (
            <EmailLoadingMessages message="Loading your email accounts..." />
          ) : !hasConnectedEmail &&
            grantsQuery.isError &&
            // 401/403 are never retried — they fall through to the connect
            // screen. An offline or 5xx failure keeps the Retry screen.
            httpStatusOf(grantsQuery.error) !== 401 &&
            httpStatusOf(grantsQuery.error) !== 403 ? (
            <div className="p-4">
              <CompactErrorFallback
                message="Couldn't load your email accounts."
                onRetry={() => void grantsQuery.refetch()}
              />
            </div>
          ) : !hasConnectedEmail ? (
            // Email setup screen — only once the list settled empty
            <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-6">
              <Image
                src="/svg/mail.svg"
                alt="Mail"
                width={120}
                height={120}
                className="object-contain dark:invert dark:brightness-0 dark:filter"
              />
              <div className="space-y-2">
                <h3 className="text-xl font-semibold">Connect Your Email</h3>
                <p className="text-sm text-muted-foreground max-w-md">
                  To use email communication, you need to connect your email account first.
                </p>
              </div>

              <TooltipProvider delayDuration={0}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      onClick={() => {
                        setIsOpen(false);
                        router.push(tenantSettingsPath("integrations"));
                      }}
                      className="gap-2"
                    >
                      <Settings className="h-4 w-4" />
                      Go to Integrations
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p>Connect your email in settings</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          ) : !hasActiveGrants || isSelectedGrantExpired ? (
            // All grants are expired or selected grant is expired
            <EmailExpiredGrant
              grantUuid={staleGrant?.uuid}
              authenticatedEmail={staleGrant?.authenticated_email}
              provider={staleGrant?.provider}
              onClose={() => setIsOpen(false)}
            />
          ) : showThreadList ? (
            // Show thread list for selecting a thread
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between gap-3 p-4 border-b border-border shrink-0">
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-sm">Select Email Thread</h3>
                  <p className="text-xs text-muted-foreground">Choose a thread to view</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setShowThreadList(false)}>
                  Cancel
                </Button>
              </div>
              <div className="flex-1 min-h-0">
                <EmailThreadList
                  grantUuid={selectedGrantUuid || grants[0]?.uuid || ""}
                  loadUuid={loadUuid}
                  selectedThreadId={selectedThreadId}
                  onSelectThread={(thread) => {
                    setSelectedThreadId(thread.id);
                    setShowThreadList(false);
                  }}
                  showSearch={true}
                  disabled={false}
                />
              </div>
            </div>
          ) : !selectedThreadId ? (
            // Has email grant but no thread selected - show EmailNoThreads
            <EmailNoThreads
              authenticatedEmail={
                grants.find((g) => g.uuid === selectedGrantUuid)?.authenticated_email
              }
              grantUuid={selectedGrantUuid || grants[0]?.uuid || ""}
              loadUuid={loadUuid}
              onSelectGrant={setSelectedGrantUuid}
              onClose={() => setIsOpen(false)}
            />
          ) : messagesQuery.isPending ? (
            // Loading messages state
            <EmailLoadingMessages
              authenticatedEmail={
                grants.find((g) => g.uuid === selectedGrantUuid)?.authenticated_email
              }
              message="Loading your messages..."
            />
          ) : (
            // Has both email grant and threadId - show email messages
            <>
              {/* Email Header */}
              <div className="flex items-center justify-between gap-3 p-4 border-b border-border">
                {hasEmailAttributes ? (
                  // Show EmailAttributeSwitcher when load has email attributes
                  <>
                    <EmailAttributeSwitcher
                      attributes={emailAttributes as EmailAttribute[]}
                      selectedAttributeUuid={
                        emailAttributes.find(
                          (attr: EmailAttribute) => attr.nylas_thread_id === selectedThreadId,
                        )?.uuid
                      }
                      onSelectAttribute={(attr: EmailAttribute) => {
                        setSelectedThreadId(attr.nylas_thread_id);
                        setSelectedGrantUuid(attr.grant.uuid);
                      }}
                      onAddNewEmail={() => {
                        setShowThreadList(true);
                      }}
                      onDeleteAttribute={async (attr: EmailAttribute) => {
                        try {
                          // Show deleting toast
                          toast.custom(() => (
                            <div className="rounded-md border border-red-500/50 px-4 py-3 text-red-600 bg-background shadow-lg">
                              <p className="text-sm">
                                <InfoIcon
                                  className="me-3 -mt-0.5 inline-flex opacity-60"
                                  size={16}
                                  aria-hidden="true"
                                />
                                Removing email thread association...
                              </p>
                            </div>
                          ));

                          await deleteAttribute(attr.uuid);

                          // If we deleted the currently selected thread, clear selection
                          if (attr.nylas_thread_id === selectedThreadId) {
                            setSelectedThreadId(undefined);
                          }

                          // Show success toast
                          toast.custom(() => (
                            <div className="rounded-md border border-green-500/50 px-4 py-3 text-green-600 bg-background shadow-lg">
                              <p className="text-sm">
                                <InfoIcon
                                  className="me-3 -mt-0.5 inline-flex opacity-60"
                                  size={16}
                                  aria-hidden="true"
                                />
                                Email thread association removed successfully
                              </p>
                            </div>
                          ));
                        } catch (error) {
                          // HTTP failures are already reported by the interceptor (no-op here).
                          logger.captureException(error, {
                            source: "email-component/delete-attribute",
                          });
                          showApiErrorToast(error, "Could not remove the thread association.");
                        }
                      }}
                    />
                    <EmailGrantSwitcher
                      selectedGrantUuid={selectedGrantUuid}
                      onSelectGrant={(grantUuid) => {
                        setSelectedGrantUuid(grantUuid);
                      }}
                    />
                  </>
                ) : (
                  // Fallback to subject + grant switcher when no attributes
                  <>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-sm truncate">
                        {emails.length > 0
                          ? emails[0]?.subject || "New Email Thread"
                          : "New Email Thread"}
                      </h3>
                      <p className="text-xs text-muted-foreground">Connected Email</p>
                    </div>
                    <EmailGrantSwitcher
                      selectedGrantUuid={selectedGrantUuid}
                      onSelectGrant={setSelectedGrantUuid}
                    />
                  </>
                )}
              </div>

              {/* Email Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {emails.map((email) => (
                  <EmailMessageRow
                    key={email.id}
                    email={email}
                    grantUuid={selectedGrantUuid}
                    onReply={canSendEmail ? handleReply : undefined}
                    onContextMenuOpenChange={setContextMenuOpen}
                    onOverlayOpenChange={setRowOverlayOpen}
                  />
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input */}
              {canSendEmail ? (
                <EmailComposer
                  // One composer per thread: its recipients, subject and
                  // attachments are a snapshot of the thread it was opened on,
                  // and a draft carried into another thread went to that
                  // thread's people. Switching thread starts a clean reply.
                  key={`${selectedGrantUuid ?? ""}:${selectedThreadId ?? ""}`}
                  grantUuid={selectedGrantUuid}
                  threadId={selectedThreadId}
                  emails={emails}
                  replyingTo={activeReplyingTo}
                  setReplyingTo={setReplyingTo}
                  editorRef={editorRef}
                />
              ) : null}
            </>
          )}
        </PopoverContent>
      </Popover>
    </>
  );
}
