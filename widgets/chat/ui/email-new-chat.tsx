"use client";

import * as React from "react";
import { ArrowLeft, Paperclip, SendHorizonal, X } from "lucide-react";

import { useSendEmailMessageMutation } from "@/features/email";
import type { EmailRecipient } from "@/features/email";
import { cn } from "@/shared/lib/cn";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";

export interface EmailNewChatProps {
  /** Mailbox the email is sent from; without one there is nothing to send with. */
  grantUuid: string | undefined;
  onBack: () => void;
  className?: string;
}

/** Splits "a@x.com, b@y.com" into recipients; blank entries are dropped. */
function parseRecipients(value: string): EmailRecipient[] {
  return value
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((email) => ({ email }));
}

/**
 * "New email" (Figma 2893:70444) — compose a fresh thread from the Email tab.
 *
 * Recipients live in a collapsible card above the composer, exactly where the
 * reply flow puts them; the body is typed in the same message pill the rest of
 * the panel uses, so the screen reads as a conversation that has not started
 * rather than a form.
 */
export function EmailNewChat({ grantUuid, onBack, className }: EmailNewChatProps) {
  const [recipientsOpen, setRecipientsOpen] = React.useState(true);
  const [to, setTo] = React.useState("");
  const [cc, setCc] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const [files, setFiles] = React.useState<File[]>([]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const sendEmail = useSendEmailMessageMutation();

  const recipients = parseRecipients(to);
  const canSend =
    Boolean(grantUuid) && recipients.length > 0 && body.trim().length > 0 && !sendEmail.isPending;

  const handleSend = async () => {
    if (!canSend || !grantUuid) return;
    try {
      await sendEmail.mutateAsync({
        grant_uuid: grantUuid,
        to: recipients,
        cc: parseRecipients(cc),
        subject: subject.trim(),
        body: body.trim(),
        files,
      });
      showSuccessToast("Email sent");
      onBack();
    } catch (error) {
      showApiErrorToast(error, "Could not send the email.");
    }
  };

  return (
    <div className={cn("flex h-full min-h-0 flex-col bg-surface", className)}>
      <header className="flex h-[65px] shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to email threads"
          className="flex size-10 shrink-0 items-center justify-center rounded-[14px] border border-line bg-surface-card text-label"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <span className="flex h-10 items-center rounded-[14px] border border-line bg-surface-card px-3 text-base font-medium leading-6 text-label">
          new email
        </span>

        {/* Mirrors the back button so the title stays optically centred. */}
        <span className="size-10 shrink-0" aria-hidden />
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 pt-4">
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <p className="text-sm text-label-secondary">
            {grantUuid
              ? "No messages yet"
              : "Connect a mailbox before sending — there is no account to send from."}
          </p>
        </div>

        {recipientsOpen ? (
          <div className="flex shrink-0 flex-col gap-2 rounded-[20px] border border-line bg-surface-card p-3">
            <div className="flex items-center justify-between">
              <span className="text-base font-medium leading-6 text-label">Email Recipients</span>
              <button
                type="button"
                onClick={() => setRecipientsOpen(false)}
                aria-label="Hide recipients"
                className="text-label-tertiary hover:text-label"
              >
                <X className="size-5" />
              </button>
            </div>

            <RecipientField label="To" value={to} onChange={setTo} placeholder="name@company.com" />
            <RecipientField label="CC" value={cc} onChange={setCc} placeholder="Optional" />
            <RecipientField
              label="Subject"
              value={subject}
              onChange={setSubject}
              placeholder="Optional"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setRecipientsOpen(true)}
            className="shrink-0 rounded-[20px] border border-line bg-surface-card p-3 text-left text-sm text-label-secondary"
          >
            {recipients.length > 0
              ? `To: ${recipients.map((r) => r.email).join(", ")}`
              : "Add recipients"}
          </button>
        )}
      </div>

      <div className="shrink-0 border-t border-line bg-surface px-4 py-3">
        {files.length > 0 ? (
          <div className="mb-2 flex flex-wrap gap-2">
            {files.map((file, index) => (
              <span
                key={`${file.name}-${index}`}
                className="flex items-center gap-1.5 rounded-full border border-line bg-surface-card px-3 py-1 text-xs text-label-secondary"
              >
                <Paperclip className="h-3 w-3 shrink-0" />
                <span className="max-w-[140px] truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== index))}
                  aria-label={`Remove ${file.name}`}
                  className="text-label-tertiary hover:text-label"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="sr-only"
            onChange={(e) => setFiles((prev) => [...prev, ...Array.from(e.target.files ?? [])])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach a file"
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label"
          >
            <Paperclip className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-surface-card px-4 py-2">
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder="Your message…"
              className="min-w-0 flex-1 bg-transparent text-sm text-label outline-none placeholder:text-label-secondary"
            />
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!canSend}
              aria-label="Send email"
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-full text-white transition-opacity",
                canSend ? "bg-primary" : "bg-primary/40",
              )}
            >
              {sendEmail.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <SendHorizonal className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** One 50px labelled row from the design: label on the left, value on the right. */
function RecipientField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="flex h-[50px] items-center gap-3 rounded-[12px] border border-line bg-surface px-3">
      <span className="shrink-0 text-sm font-medium leading-5 text-label-secondary">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-right text-sm text-label outline-none placeholder:text-label-tertiary"
      />
    </label>
  );
}
