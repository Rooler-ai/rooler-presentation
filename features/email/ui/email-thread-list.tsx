"use client";

import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { logger } from "@/shared/lib";

import React, { useCallback, useState, useEffect } from "react";
import { InfiniteScrollSentinel } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import { Input } from "@/shared/ui/components/input";
import { Search, Paperclip, X } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  EmailThreadFilter,
  defaultEmailFilterState,
  type EmailThreadFilterState,
} from "./email-thread-filter";
import type { EmailThread } from "@/features/email/model/thread-types";
import {
  useAssociateEmailAttributeWithLoad,
  useCreateEmailAttribute,
  useEmailAttributesList,
} from "@/entities/email";
import { showEmailThreadAssociationToast } from "./email-thread-association-toast";
import { useEmailThreadsListQuery } from "../hooks/use-email-threads-list-query";
import { usePropagateEmailAttributeMutation } from "../hooks/use-propagate-email-attribute-mutation";

interface EmailThreadListProps {
  grantUuid: string;
  loadUuid?: string; // Load UUID to associate thread with
  selectedThreadId?: string | null;
  onSelectThread: (thread: EmailThread) => void;
  showSearch?: boolean;
  disabled?: boolean;
}

/**
 * Email Thread List Component
 *
 * Fetches and displays a list of email threads with search functionality.
 * Shows thread subject, snippet, participant count, and unread indicator.
 * If loadUuid is provided, creates an attribute when a thread is clicked.
 *
 * @example
 * ```tsx
 * <EmailThreadList
 *   grantUuid="grant-uuid-123"
 *   loadUuid="load-uuid-456" // Optional: Associate thread with load
 *   selectedThreadId={activeThreadId}
 *   onSelectThread={(thread) => console.log('Selected:', thread)}
 *   showSearch={true}
 *   disabled={false}
 * />
 * ```
 */
export default function EmailThreadList({
  grantUuid,
  loadUuid,
  selectedThreadId,
  onSelectThread,
  showSearch = true,
  disabled = false,
}: EmailThreadListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [filters, setFilters] = useState<EmailThreadFilterState>(defaultEmailFilterState);

  const { mutateAsync: createAttribute } = useCreateEmailAttribute();
  const { mutateAsync: associateAttribute } = useAssociateEmailAttributeWithLoad();
  const emailAttributes = useEmailAttributesList();
  const getAttributeByThreadId = (threadId: string) =>
    emailAttributes.find((a) => a.nylas_thread_id === threadId) ?? null;
  const propagateMutation = usePropagateEmailAttributeMutation();

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  /* The list scrolls inside this element, not the page — so it, and not the
     document viewport, is the sentinel's `root`. Against the viewport the
     sentinel is clipped by the panel and never intersects. */
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null);

  const { threads, isLoading, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useEmailThreadsListQuery({
      grantUuid,
      debouncedSearch: debouncedSearchQuery,
      filters,
      enabled: Boolean(grantUuid),
    });
  /* Stable, so the sentinel keeps one IntersectionObserver instead of
     rebuilding it on every render (its effect keys on `onVisible`). */
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);

  /**
   * Get initials for avatar fallback from thread participants
   */
  const getInitials = (thread: EmailThread): string => {
    if (thread.participants.length > 0) {
      const firstParticipant = thread.participants[0];
      if (firstParticipant?.name) {
        const names = firstParticipant.name.split(" ");
        if (names.length >= 2) {
          return (names[0]?.[0] || "") + (names[1]?.[0] || "");
        }
        return firstParticipant.name.slice(0, 2);
      }
      if (firstParticipant?.email) {
        return firstParticipant.email.slice(0, 2).toUpperCase();
      }
    }
    return "?";
  };

  /**
   * Get display name for thread
   */
  const getThreadName = (thread: EmailThread): string => {
    if (thread.participants.length > 0) {
      const names = thread.participants.map((p) => p.name || p.email.split("@")[0]);
      if (names.length > 2) {
        return `${names[0]}, ${names[1]}, +${names.length - 2} more`;
      }
      return names.join(", ");
    }
    return "Unknown";
  };

  /**
   * Format date for display
   */
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
    } else if (diffDays === 1) {
      return "Yesterday";
    } else if (diffDays < 7) {
      return date.toLocaleDateString("en-US", { weekday: "short" });
    } else {
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }
  };

  /**
   * Handle clearing search
   */
  const handleClearSearch = () => {
    setSearchQuery("");
  };

  return (
    <div className="flex flex-col h-full">
      {/* Search Bar */}
      {showSearch && (
        <div className="p-3 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search threads..."
                className="pl-9 pr-9 h-9"
              />
              {searchQuery && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                  onClick={handleClearSearch}
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>

            {/* Filter Button */}
            <EmailThreadFilter
              filters={filters}
              onFiltersChange={setFilters}
              grantUuid={grantUuid}
            />
          </div>
        </div>
      )}

      {/* Thread List - Scrollable */}
      <div ref={setScrollRoot} className="flex-1 overflow-y-auto min-h-0">
        <div className="p-2 space-y-1">
          {isLoading ? (
            // Loading skeletons
            Array.from({ length: 5 }).map((_, i) => (
              <div key={`skeleton-${i}`} className="flex items-center gap-3 p-3 rounded-lg">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
            ))
          ) : error ? (
            // A failed fetch must not read as "no threads" (guide §2.1)
            <CompactErrorFallback
              className="m-2"
              message="Couldn't load email threads"
              onRetry={() => void refetch()}
            />
          ) : threads.length === 0 ? (
            // Empty state
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
                <Search className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">
                {searchQuery ? "No threads found" : "No email threads available"}
              </p>
            </div>
          ) : (
            // Thread items
            threads.map((thread) => {
              const isSelected = selectedThreadId === thread.id;
              const displayName = getThreadName(thread);
              const initials = getInitials(thread);
              const latestDate =
                thread.latest_message_received_date || thread.latest_message_sent_date;

              return (
                <button
                  key={thread.id}
                  onClick={async () => {
                    if (disabled) return;

                    // If loadUuid is provided, create attribute if it doesn't exist
                    if (loadUuid) {
                      const existingAttribute = getAttributeByThreadId(thread.id);

                      // A tracked thread not yet on THIS load: associate it via
                      // PATCH — without this the pick silently linked nothing
                      // and the live-board Send button stayed inactive.
                      if (existingAttribute && existingAttribute.load?.uuid !== loadUuid) {
                        try {
                          await associateAttribute({
                            uuid: existingAttribute.uuid,
                            loadUuid,
                          });
                        } catch (error) {
                          // HTTP failures are already reported by the interceptor.
                          logger.captureException(error, {
                            source: "email-thread-list/associate-attribute",
                          });
                          showApiErrorToast(error, "Could not associate the thread.");
                          return;
                        }
                      }

                      if (!existingAttribute) {
                        try {
                          const attributeUuid = await createAttribute({
                            nylas_thread_id: thread.id,
                            grant_uuid: grantUuid,
                            workflow_status: "associated",
                            subject: thread.subject || "",
                            custom_subject: "",
                            snippet: thread.snippet || "",
                            load_uuid: loadUuid,
                          });

                          showEmailThreadAssociationToast({
                            threadSubject: thread.subject || "(No Subject)",
                            onPropagate: async () => {
                              try {
                                // Load-linked thread: the backend shares within the load's company.
                                await propagateMutation.mutateAsync({
                                  attributeUuid: attributeUuid.uuid,
                                });
                              } catch (error) {
                                // The MutationCache already reported the failure (F051).
                                showApiErrorToast(error, "Could not share the thread association.");
                              }
                            },
                          });
                        } catch (error) {
                          // HTTP failures are already reported by the interceptor (no-op here).
                          logger.captureException(error, {
                            source: "email-thread-list/create-attribute",
                          });
                          showApiErrorToast(error, "Could not associate the thread.");
                          return; // Don't call onSelectThread if creation failed
                        }
                      }
                    }

                    // Call the original onSelectThread
                    onSelectThread(thread);
                  }}
                  disabled={disabled}
                  className={cn(
                    "w-full flex items-start gap-3 p-3 rounded-lg transition-colors",
                    "hover:bg-accent text-left relative",
                    isSelected && "bg-accent",
                    disabled && "opacity-50 cursor-not-allowed",
                  )}
                >
                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="text-xs bg-green-600/10 text-green-600">
                        {initials}
                      </AvatarFallback>
                    </Avatar>

                    {/* Unread indicator */}
                    {thread.unread && (
                      <div className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-primary ring-2 ring-background" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    {/* Top row: Name + Time */}
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <p
                        className={cn(
                          "font-medium text-sm truncate",
                          thread.unread && "font-semibold",
                        )}
                      >
                        {displayName}
                      </p>
                      {latestDate && (
                        <span className="text-xs text-muted-foreground shrink-0">
                          {formatDate(latestDate)}
                        </span>
                      )}
                    </div>

                    {/* Subject */}
                    <p
                      className={cn(
                        "text-sm truncate mb-1",
                        thread.unread ? "font-medium" : "text-muted-foreground",
                      )}
                    >
                      {thread.subject || "(No Subject)"}
                    </p>

                    {/* Snippet + Metadata */}
                    <div className="flex items-center gap-2">
                      <p className="text-xs text-muted-foreground truncate flex-1">
                        {thread.snippet || "No preview available"}
                      </p>

                      {/* Icons */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {thread.has_attachments && (
                          <Paperclip className="h-3 w-3 text-muted-foreground" />
                        )}
                        {thread.starred && <span className="text-amber-500">★</span>}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}

          {/* Asks for the next cursor page as the foot of the list scrolls into
              view. `root` is the scroller above — against the document viewport
              this sentinel sits inside a clipped panel and never intersects.
              Rendered only while the server still has a cursor for us, so a
              fully loaded list carries no observer at all. */}
          {hasNextPage ? (
            <InfiniteScrollSentinel
              onVisible={loadMore}
              disabled={isFetchingNextPage}
              resetKey={threads.length}
              root={scrollRoot}
            />
          ) : null}
          {isFetchingNextPage ? (
            <div className="flex items-center justify-center py-2 text-xs text-muted-foreground">
              Loading more…
            </div>
          ) : null}
        </div>
      </div>

      {/* Footer info - Fixed at bottom. With paging the count is what has
          loaded so far, and says so while more is still to come. */}
      {!isLoading && threads.length > 0 && (
        <div className="p-3 border-t border-border shrink-0">
          <p className="text-xs text-muted-foreground text-center">
            {threads.length} thread{threads.length !== 1 ? "s" : ""}
            {hasNextPage ? " loaded" : ""}
          </p>
        </div>
      )}
    </div>
  );
}
