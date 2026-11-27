import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import React from "react";
import { cn } from "@/shared/lib/cn";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/shared/ui/components/context-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { Paperclip, Trash2, MailOpen, CircleCheckIcon } from "lucide-react";
import { toast } from "sonner";
import {
  markEmailAttributeRead,
  useCreateEmailAttribute,
  useEmailThreadsStore,
} from "@/entities/email";
import type { EmailThread } from "@/features/email/model/thread-types";
import { emailThreadsClient } from "@/features/email/lib/email-threads-client";
import { markEmailThreadAsRead } from "@/features/email";
import { PERMISSIONS, useCan } from "@/shared/rbac";

function formatDate(thread: EmailThread): string {
  const date = new Date(
    thread.latest_message_received_date || thread.latest_message_sent_date || Date.now(),
  );
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0)
    return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return date.toLocaleDateString("en-US", { weekday: "short" });
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

interface EmailThreadRowProps {
  thread: EmailThread;
  isSelected: boolean;
  grantUuid: string | undefined;
  onSelect: (thread: EmailThread) => void;
}

/**
 * One email thread in the section list: subject/snippet, hover actions (mark
 * read / delete), status indicators, and a context menu (reply-later / set-aside).
 * Owns its own hover state and talks to the email stores directly.
 */
export function EmailThreadRow({ thread, isSelected, grantUuid, onSelect }: EmailThreadRowProps) {
  const [isHovered, setIsHovered] = React.useState(false);

  const markThreadAsRead = useEmailThreadsStore((state) => state.markThreadAsRead);
  const deleteThreadFromStore = useEmailThreadsStore((state) => state.deleteThread);
  const addThreadToStore = useEmailThreadsStore((state) => state.addThread);
  const markAttributeAsRead = markEmailAttributeRead;
  const { mutateAsync: createEmailAttribute } = useCreateEmailAttribute();
  // Marking read and deleting change the mail at the provider — `email:send`.
  const canSendEmail = useCan(PERMISSIONS.EMAIL_SEND);

  const truncatedSubject =
    (thread.subject || "(No Subject)").length > 40
      ? (thread.subject || "(No Subject)").slice(0, 40) + "..."
      : thread.subject || "(No Subject)";
  const truncatedSnippet =
    (thread.snippet || "").length > 50
      ? (thread.snippet || "").slice(0, 50) + "..."
      : thread.snippet || "";
  const hasUnread = thread.unread;

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          className={cn(
            "w-full flex items-center gap-2 p-3 rounded-lg transition-colors relative group",
            "hover:bg-accent text-left",
            isSelected && "bg-accent",
          )}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <button
            onClick={() => {
              if (thread.unread && grantUuid && canSendEmail) {
                markThreadAsRead(thread.id);
                markAttributeAsRead(thread.id);
                markEmailThreadAsRead({
                  grant_uuid: grantUuid,
                  thread_id: thread.id,
                });
              }
              onSelect(thread);
            }}
            className="flex-1 min-w-0 text-left"
          >
            <p className={cn("text-sm", thread.unread && "font-semibold")}>{truncatedSubject}</p>
            <p className="text-xs text-muted-foreground">{truncatedSnippet}</p>
          </button>

          {/* Action buttons - appear on hover */}
          <div
            className={cn(
              "flex items-center gap-1 shrink-0 transition-opacity",
              isHovered ? "opacity-100" : "opacity-0 pointer-events-none",
            )}
          >
            {/* Mark as Read - only show if unread */}
            {hasUnread && canSendEmail && (
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!grantUuid) return;
                        markThreadAsRead(thread.id);
                        markAttributeAsRead(thread.id);
                        markEmailThreadAsRead({
                          grant_uuid: grantUuid,
                          thread_id: thread.id,
                        });
                        toast.custom(() => (
                          <div className="rounded-md border border-green-500/50 px-4 py-3 text-green-600 bg-background shadow-lg">
                            <p className="text-sm">
                              <MailOpen
                                className="me-3 -mt-0.5 inline-flex opacity-60"
                                size={16}
                                aria-hidden="true"
                              />
                              Marked as read
                            </p>
                          </div>
                        ));
                      }}
                      className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                    >
                      <MailOpen className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    Mark as read
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}

            {/* Delete button - on hover, for `email:send` */}
            {canSendEmail && (
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (!grantUuid) return;

                        // Optimistically remove from store
                        deleteThreadFromStore(thread.id);

                        toast.custom(() => (
                          <div className="rounded-md border border-red-500/50 px-4 py-3 text-red-600 bg-background shadow-lg">
                            <p className="text-sm">
                              <Trash2
                                className="me-3 -mt-0.5 inline-flex opacity-60"
                                size={16}
                                aria-hidden="true"
                              />
                              Thread deleted
                            </p>
                          </div>
                        ));

                        // Call API to delete on server
                        try {
                          await emailThreadsClient.deleteThread(thread.id, {
                            grant_uuid: grantUuid,
                          });
                        } catch (error: unknown) {
                          // The server still has it — put the row back so the
                          // list does not lie (F031), in the search results too
                          // when that is the list on screen. Reported by the interceptor.
                          addThreadToStore(
                            { ...thread, grant_uuid: grantUuid },
                            { restoreToSearch: true },
                          );
                          showApiErrorToast(error, "Could not delete the thread.");
                        }
                      }}
                      className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    Delete thread
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>

          {/* Status indicators - hide when action buttons are showing */}
          {!isHovered && (
            <div className="flex items-center gap-1.5 shrink-0">
              {thread.has_attachments && <Paperclip className="h-3 w-3 text-muted-foreground" />}
              {thread.starred && <span className="text-amber-500">★</span>}
              {thread.unread && <div className="h-2 w-2 rounded-full bg-primary" />}
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {formatDate(thread)}
              </span>
            </div>
          )}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem
          onClick={() => {
            if (!grantUuid) return;
            createEmailAttribute({
              nylas_thread_id: thread.id,
              grant_uuid: grantUuid,
              workflow_status: "reply_later",
              subject: thread.subject || "",
              custom_subject: "",
              snippet: thread.snippet || "",
            })
              .then(() =>
                toast.custom(() => (
                  <div className="rounded-md border border-green-500/50 px-4 py-3 text-green-600 bg-background shadow-lg">
                    <p className="text-sm">
                      <CircleCheckIcon
                        className="me-3 -mt-0.5 inline-flex opacity-60"
                        size={16}
                        aria-hidden="true"
                      />
                      Marked for reply later
                    </p>
                  </div>
                )),
              )
              .catch((e: unknown) => showApiErrorToast(e, "Could not mark for reply later."));
          }}
        >
          Reply Later
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          onClick={() => {
            if (!grantUuid) return;
            createEmailAttribute({
              nylas_thread_id: thread.id,
              grant_uuid: grantUuid,
              workflow_status: "set_aside",
              subject: thread.subject || "",
              custom_subject: "",
              snippet: thread.snippet || "",
            })
              .then(() =>
                toast.custom(() => (
                  <div className="rounded-md border border-green-500/50 px-4 py-3 text-green-600 bg-background shadow-lg">
                    <p className="text-sm">
                      <CircleCheckIcon
                        className="me-3 -mt-0.5 inline-flex opacity-60"
                        size={16}
                        aria-hidden="true"
                      />
                      Set aside
                    </p>
                  </div>
                )),
              )
              .catch((e: unknown) => showApiErrorToast(e, "Could not set the thread aside."));
          }}
        >
          Set Aside
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
