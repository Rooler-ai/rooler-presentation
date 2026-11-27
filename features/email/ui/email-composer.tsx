"use client";

import { htmlToPlainText } from "@/shared/lib/html-to-text";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import React, { useEffect, useState, useRef } from "react";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Send,
  Paperclip,
  Reply,
  X,
  Image as ImageIcon,
  Video,
  FileText,
  InfoIcon,
} from "lucide-react";
import {
  EditorProvider,
  EditorBubbleMenu,
  EditorSelector,
  EditorFormatBold,
  EditorFormatItalic,
  EditorFormatUnderline,
  EditorFormatStrike,
  EditorLinkSelector,
  EditorClearFormatting,
  type Editor,
} from "@/shared/ui/components/kibo-ui/editor";
import { toast } from "sonner";
import { useEmailGrants } from "@/entities/email";
import { useSendEmailMessageMutation } from "../hooks/use-send-email-message-mutation";
import type { ThreadEmailViewModel, ThreadEmailAttachmentView } from "../model/thread-messages";
import { renderEmailContent } from "../lib/render-email-content";

type Email = ThreadEmailViewModel;
type EmailAttachment = ThreadEmailAttachmentView;

interface EmailRecipients {
  to: Array<{ name?: string; email: string }>;
  cc: Array<{ name?: string; email: string }>;
  bcc: Array<{ name?: string; email: string }>;
  from?: { name?: string; email: string };
  reply_to?: Array<{ name?: string; email: string }>;
  subject?: string;
}

interface EmailComposerProps {
  grantUuid?: string;
  threadId?: string;
  /** Thread messages — used to seed reply recipients and the reply target */
  emails: Email[];
  /** Lifted reply target — the message list's Reply action also sets this */
  replyingTo: Email | null;
  setReplyingTo: (email: Email | null) => void;
  /** Lifted editor ref so the message list's Reply action can focus the editor */
  editorRef: React.MutableRefObject<Editor | null>;
}

/**
 * Email reply composer: recipients editor (To/Cc), reply preview, attachments
 * (file picker + clipboard paste), rich-text body, and send. Sends via
 * useSendEmailMessageMutation and clears itself on success.
 */
export function EmailComposer({
  grantUuid,
  threadId,
  emails,
  replyingTo,
  setReplyingTo,
  editorRef,
}: EmailComposerProps) {
  const grants = useEmailGrants();
  const sendMutation = useSendEmailMessageMutation();

  const [hasEditorContent, setHasEditorContent] = useState(false);
  const [newAttachments, setNewAttachments] = useState<EmailAttachment[]>([]);
  const [emailRecipients, setEmailRecipients] = useState<EmailRecipients | null>(null);
  const [showEmailRecipients, setShowEmailRecipients] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize email recipients when user starts typing
  useEffect(() => {
    if (hasEditorContent && !emailRecipients && emails.length > 0) {
      const currentGrant = grants.find((g) => g.uuid === grantUuid);
      const currentUserEmail = currentGrant?.authenticated_email;

      // Get all unique participants from the thread (excluding current user)
      const allParticipants = new Map<string, { name?: string; email: string }>();

      emails.forEach((msg) => {
        if (msg.fromEmail && msg.fromEmail !== currentUserEmail) {
          allParticipants.set(msg.fromEmail, { name: msg.from, email: msg.fromEmail });
        }
        if (msg.to) {
          msg.to
            .split(",")
            .map((e) => e.trim())
            .filter(Boolean)
            .forEach((email) => {
              if (email !== currentUserEmail) allParticipants.set(email, { email });
            });
        }
        if (msg.cc) {
          msg.cc
            .split(",")
            .map((e) => e.trim())
            .filter(Boolean)
            .forEach((email) => {
              if (email !== currentUserEmail) allParticipants.set(email, { email });
            });
        }
        if (msg.bcc) {
          msg.bcc
            .split(",")
            .map((e) => e.trim())
            .filter(Boolean)
            .forEach((email) => {
              if (email !== currentUserEmail) allParticipants.set(email, { email });
            });
        }
      });

      const latestIncomingMessage = emails.find((m) => !m.isUser);

      setEmailRecipients({
        to: Array.from(allParticipants.values()),
        cc: [],
        bcc: [],
        from: currentUserEmail ? { email: currentUserEmail, name: currentUserEmail } : undefined,
        reply_to: latestIncomingMessage?.reply_to
          ? [{ email: latestIncomingMessage.reply_to }]
          : undefined,
        subject: latestIncomingMessage?.subject || "",
      });
      setShowEmailRecipients(true);
    }
  }, [hasEditorContent, emailRecipients, emails, grantUuid, grants]);

  const handleSendEmail = async () => {
    if (!editorRef.current || editorRef.current.isEmpty) return;
    if (!grantUuid || !threadId) return;
    if (sendMutation.isPending) return;

    const htmlContent = editorRef.current.getHTML();

    const messageToReply = replyingTo || emails[emails.length - 1];
    if (!messageToReply) return;

    const extractEmail = (emailString: string): string => {
      const match = emailString.match(/<(.+?)>/);
      return match ? match[1] || emailString.trim() : emailString.trim();
    };

    const recipientsToUse = emailRecipients || {
      to: messageToReply.fromEmail
        ? [{ email: messageToReply.fromEmail }]
        : messageToReply.from
          ? [{ email: extractEmail(messageToReply.from) }]
          : [],
      cc: messageToReply.cc
        ? messageToReply.cc.split(",").map((email) => ({ email: extractEmail(email.trim()) }))
        : [],
      bcc: messageToReply.bcc
        ? messageToReply.bcc.split(",").map((email) => ({ email: extractEmail(email.trim()) }))
        : [],
      reply_to: messageToReply.reply_to
        ? messageToReply.reply_to.split(",").map((email) => ({ email: extractEmail(email.trim()) }))
        : undefined,
      subject: messageToReply.subject || "Re: Email Thread",
    };

    const files = newAttachments
      .map((att) => att.file)
      .filter((file): file is File => file !== undefined);

    const sendingToastId = toast.custom(() => (
      <div className="rounded-md border border-blue-500/50 px-4 py-3 text-blue-600 bg-background shadow-lg">
        <p className="text-sm">
          <Send className="me-3 -mt-0.5 inline-flex opacity-60 animate-pulse" size={16} />
          Sending email...
        </p>
      </div>
    ));

    try {
      await sendMutation.mutateAsync({
        grant_uuid: grantUuid,
        to: recipientsToUse.to,
        subject: recipientsToUse.subject || "",
        body: htmlContent,
        cc: recipientsToUse.cc && recipientsToUse.cc.length > 0 ? recipientsToUse.cc : undefined,
        bcc:
          recipientsToUse.bcc && recipientsToUse.bcc.length > 0 ? recipientsToUse.bcc : undefined,
        reply_to: recipientsToUse.reply_to,
        reply_to_message_id: messageToReply.id,
        is_plaintext: false,
        files: files.length > 0 ? files : undefined,
      });

      setNewAttachments([]);
      setHasEditorContent(false);
      setReplyingTo(null);
      setEmailRecipients(null);
      setShowEmailRecipients(false);

      if (editorRef.current) {
        editorRef.current.commands.clearContent();
      }

      toast.dismiss(sendingToastId);

      toast.custom(() => (
        <div className="rounded-md border border-green-500/50 px-4 py-3 text-green-600 bg-background shadow-lg">
          <p className="text-sm">
            <InfoIcon className="me-3 -mt-0.5 inline-flex opacity-60" size={16} />
            Email sent successfully!
          </p>
        </div>
      ));
    } catch (error) {
      // The MutationCache already reported the failure — only decide what the user sees.
      toast.dismiss(sendingToastId);
      showApiErrorToast(error, "Could not send the email.");
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);

    files.forEach((file) => {
      const fileType = file.type.startsWith("image/")
        ? "image"
        : file.type.startsWith("video/")
          ? "video"
          : "document";

      const attachment: EmailAttachment = {
        id: `${Date.now()}-${Math.random()}`,
        name: file.name,
        size: (file.size / (1024 * 1024)).toFixed(1) + " MB",
        type: fileType,
        url: URL.createObjectURL(file),
        file,
      };

      setNewAttachments((prev) => [...prev, attachment]);
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeAttachment = (attachmentId: string) => {
    setNewAttachments((prev) => prev.filter((att) => att.id !== attachmentId));
  };

  const getFileIcon = (type: string) => {
    switch (type) {
      case "image":
        return <ImageIcon className="h-4 w-4" />;
      case "video":
        return <Video className="h-4 w-4" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  return (
    <div className="p-4 border-t border-border shrink-0">
      {/* Email Recipients Editor */}
      {showEmailRecipients && emailRecipients && (
        <div className="mb-3 p-3 bg-muted/50 rounded-lg border">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-muted-foreground">Email Recipients</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5"
              onClick={() => setShowEmailRecipients(false)}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>

          {/* TO field */}
          <div className="mb-2">
            <div className="flex items-start gap-2">
              <label className="text-xs font-medium text-muted-foreground w-12 pt-1.5">To:</label>
              <div className="flex-1 flex flex-wrap gap-1">
                {emailRecipients.to.map((recipient, index) => (
                  <div
                    key={index}
                    className="inline-flex items-center gap-1 bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs"
                  >
                    <span>{recipient.name || recipient.email}</span>
                    <button
                      onClick={() => {
                        const newTo = emailRecipients.to.filter((_, i) => i !== index);
                        setEmailRecipients({ ...emailRecipients, to: newTo });
                      }}
                      className="hover:bg-primary/20 rounded-full p-0.5"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
                <input
                  type="email"
                  placeholder="Add recipient..."
                  className="flex-1 min-w-[150px] bg-transparent outline-none text-xs py-1"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.currentTarget.value.trim()) {
                      e.preventDefault();
                      const email = e.currentTarget.value.trim();
                      setEmailRecipients({
                        ...emailRecipients,
                        to: [...emailRecipients.to, { email }],
                      });
                      e.currentTarget.value = "";
                    }
                  }}
                />
              </div>
            </div>
          </div>

          {/* CC field */}
          <div className="mb-2">
            <div className="flex items-start gap-2">
              <label className="text-xs font-medium text-muted-foreground w-12 pt-1.5">Cc:</label>
              <div className="flex-1 flex flex-wrap gap-1">
                {emailRecipients.cc.map((recipient, index) => (
                  <div
                    key={index}
                    className="inline-flex items-center gap-1 bg-blue-500/10 text-blue-600 rounded-full px-2 py-0.5 text-xs"
                  >
                    <span>{recipient.name || recipient.email}</span>
                    <button
                      onClick={() => {
                        const newCc = emailRecipients.cc.filter((_, i) => i !== index);
                        setEmailRecipients({ ...emailRecipients, cc: newCc });
                      }}
                      className="hover:bg-blue-500/20 rounded-full p-0.5"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
                <input
                  type="email"
                  placeholder="Add CC..."
                  className="flex-1 min-w-[150px] bg-transparent outline-none text-xs py-1"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.currentTarget.value.trim()) {
                      e.preventDefault();
                      const email = e.currentTarget.value.trim();
                      setEmailRecipients({
                        ...emailRecipients,
                        cc: [...emailRecipients.cc, { email }],
                      });
                      e.currentTarget.value = "";
                    }
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reply Preview */}
      {replyingTo && (
        <div className="mb-3 p-3 bg-muted rounded-lg border-l-2 border-primary flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Reply className="h-3 w-3 text-muted-foreground" />
              <p className="text-xs font-semibold text-muted-foreground">
                Replying to {replyingTo.from}
              </p>
            </div>
            <p className="text-sm truncate">
              {replyingTo.body
                ? (() => {
                    const text = htmlToPlainText(replyingTo.body);
                    return text.length > 60 ? text.substring(0, 60) + "..." : text;
                  })()
                : replyingTo.content &&
                  renderEmailContent(replyingTo.content).substring(0, 60) + "..."}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 shrink-0"
            onClick={() => setReplyingTo(null)}
          >
            <X className="h-3 w-3" />
          </Button>
        </div>
      )}

      {/* Attachments Preview */}
      {newAttachments.length > 0 && (
        <div className="mb-3 p-3 bg-muted rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <Paperclip className="h-3 w-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground font-medium">
              {newAttachments.length} file{newAttachments.length > 1 ? "s" : ""} attached
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {newAttachments.map((attachment) => (
              <div
                key={attachment.id}
                className="flex items-center gap-2 bg-background border border-border rounded px-2 py-1.5 text-xs"
              >
                {getFileIcon(attachment.type)}
                <span className="truncate max-w-[150px]">{attachment.name}</span>
                <span className="text-muted-foreground">({attachment.size})</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-4 w-4 ml-1"
                  onClick={() => removeAttachment(attachment.id)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2 items-end">
        <div className="relative flex-1">
          <div className="border rounded-md focus-within:ring-1 focus-within:ring-ring">
            <EditorProvider
              placeholder="Type your email message..."
              onUpdate={({ editor: updatedEditor }) => {
                setHasEditorContent(!updatedEditor.isEmpty);
              }}
              onCreate={({ editor: newEditor }) => {
                editorRef.current = newEditor;
              }}
              className="prose prose-sm max-w-none text-sm [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[40px] [&_.ProseMirror]:max-h-[100px] [&_.ProseMirror]:overflow-y-auto"
              editorProps={{
                attributes: {
                  class: "p-3 pr-10 focus:outline-none",
                },
                handlePaste: (view, event) => {
                  // Handle pasting images from clipboard (e.g., screenshots)
                  const clipboardData = event.clipboardData;
                  if (!clipboardData) return false;

                  const items = Array.from(clipboardData.items);
                  const imageItems = items.filter((item) => item.type.startsWith("image/"));

                  if (imageItems.length > 0) {
                    event.preventDefault();

                    imageItems.forEach((item) => {
                      const file = item.getAsFile();
                      if (file) {
                        const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
                        const extension = file.type.split("/")[1] || "png";
                        const namedFile = new globalThis.File(
                          [file],
                          `screenshot-${timestamp}.${extension}`,
                          { type: file.type },
                        );

                        const attachment: EmailAttachment = {
                          id: `${Date.now()}-${Math.random()}`,
                          name: namedFile.name,
                          size: (namedFile.size / (1024 * 1024)).toFixed(1) + " MB",
                          type: "image",
                          url: URL.createObjectURL(namedFile),
                          file: namedFile,
                        };

                        setNewAttachments((prev) => [...prev, attachment]);
                      }
                    });

                    toast.custom(() => (
                      <div className="rounded-md border border-green-500/50 px-4 py-3 text-green-600 bg-background shadow-lg">
                        <p className="text-sm">
                          <InfoIcon className="me-3 -mt-0.5 inline-flex opacity-60" size={16} />
                          Image pasted from clipboard
                        </p>
                      </div>
                    ));

                    return true;
                  }

                  return false;
                },
                handleKeyDown: (view, event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    handleSendEmail();
                    return true;
                  }
                  return false;
                },
              }}
            >
              <EditorBubbleMenu>
                <EditorSelector title="Format">
                  <EditorFormatBold />
                  <EditorFormatItalic />
                  <EditorFormatUnderline />
                  <EditorFormatStrike />
                </EditorSelector>
                <EditorLinkSelector />
                <EditorClearFormatting />
              </EditorBubbleMenu>
            </EditorProvider>

            <div className="absolute right-2 bottom-2 z-10">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 hover:bg-accent"
                onClick={() => fileInputRef.current?.click()}
                type="button"
              >
                <Paperclip className="h-4 w-4 text-muted-foreground" />
              </Button>
            </div>
          </div>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*,.pdf,.doc,.docx,.txt,.xlsx,.pptx"
            onChange={handleFileUpload}
            className="hidden"
            multiple
          />
        </div>
        <Button
          size="icon"
          onClick={handleSendEmail}
          disabled={sendMutation.isPending || (!hasEditorContent && newAttachments.length === 0)}
          className="shrink-0 h-11 w-11"
        >
          {sendMutation.isPending ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}
