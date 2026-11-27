"use client";

import DOMPurify from "dompurify";
import { useMemo } from "react";

import type { ConsentEmailPreview } from "@/shared/api/generated/models";
import { FormModal } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";

import { previewProblemMessages } from "./consent-message";

type ConsentEmailPreviewDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  isError: boolean;
  preview: ConsentEmailPreview | undefined;
};

/**
 * The rendered consent email. The backend's HTML is sanitized (DOMPurify, whole
 * document so its own `<style>` survives) and shown in a fully sandboxed iframe —
 * no scripts, forms or navigation — so the email's styles can't touch the page.
 */
const EmailFrame = ({ html, title }: { html: string; title: string }) => {
  const safeHtml = useMemo(
    () =>
      DOMPurify.sanitize(html, {
        WHOLE_DOCUMENT: true,
        FORBID_TAGS: ["script", "iframe", "form", "input", "object", "embed"],
      }),
    [html],
  );
  return (
    <iframe
      title={title}
      sandbox=""
      srcDoc={safeHtml}
      className="h-[480px] w-full rounded-xl border border-line"
    />
  );
};

const MetaLine = ({ label, value }: { label: string; value: string }) => (
  <div className="flex gap-2 text-sm leading-5">
    <span className="w-16 shrink-0 text-label-secondary">{label}</span>
    <span className="min-w-0 font-medium break-words text-label">{value}</span>
  </div>
);

export const ConsentEmailPreviewDialog = ({
  open,
  onOpenChange,
  isPending,
  isError,
  preview,
}: ConsentEmailPreviewDialogProps) => {
  const problems = previewProblemMessages(preview?.errors);
  return (
    <FormModal open={open} onOpenChange={onOpenChange} title="Consent email preview" size="lg">
      {isPending ? (
        <div className="flex h-40 items-center justify-center">
          <Spinner className="size-5 text-label-secondary" aria-label="Loading the preview" />
        </div>
      ) : isError || !preview ? (
        <p className="py-6 text-center text-sm text-label-secondary">
          The preview isn’t available right now. Close this and try again.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            {preview.from_line ? <MetaLine label="From" value={preview.from_line} /> : null}
            <MetaLine label="Subject" value={preview.subject} />
          </div>
          {problems.length ? (
            <ul role="alert" className="flex flex-col gap-1 text-xs leading-[18px] text-accent-red">
              {problems.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : null}
          <EmailFrame html={preview.html} title="Consent email" />
        </div>
      )}
    </FormModal>
  );
};
