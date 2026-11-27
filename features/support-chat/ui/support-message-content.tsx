import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import type { SupportMessage, SupportRichNode } from "@/shared/lib/posthog";

import { splitAttachments } from "../model/support-attachments";
import { MessageAttachments } from "./support-attachments";

/** Only links a person can safely follow out of the chat. */
const safeHref = (href: unknown): string | null => {
  if (typeof href !== "string") return null;
  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "mailto:" ? url.href : null;
  } catch {
    return null;
  }
};

const linkClass = "font-medium underline underline-offset-2 break-all";

function renderText(node: SupportRichNode, key: number): ReactNode {
  let out: ReactNode = node.text ?? "";
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") out = <strong>{out}</strong>;
    else if (mark.type === "italic") out = <em>{out}</em>;
    else if (mark.type === "strike") out = <s>{out}</s>;
    else if (mark.type === "code")
      // A wash of the bubble's own text colour: it shows on a light bubble and a dark one.
      out = <code className="rounded bg-current/10 px-1 font-mono text-[0.9em]">{out}</code>;
    else if (mark.type === "link") {
      const href = safeHref(mark.attrs?.href);
      if (href)
        out = (
          <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {out}
          </a>
        );
    }
  }
  return <span key={key}>{out}</span>;
}

function renderNodes(nodes: readonly SupportRichNode[] | undefined): ReactNode[] {
  return (nodes ?? []).map((node, i) => {
    switch (node.type) {
      case "text":
        return renderText(node, i);
      case "hardBreak":
        return <br key={i} />;
      case "paragraph":
        return (
          <p key={i} className="min-h-[1lh]">
            {renderNodes(node.content)}
          </p>
        );
      case "heading":
        return (
          <p key={i} className="font-semibold">
            {renderNodes(node.content)}
          </p>
        );
      case "bulletList":
        return (
          <ul key={i} className="list-disc space-y-0.5 pl-5">
            {renderNodes(node.content)}
          </ul>
        );
      case "orderedList":
        return (
          <ol key={i} className="list-decimal space-y-0.5 pl-5">
            {renderNodes(node.content)}
          </ol>
        );
      case "listItem":
        return <li key={i}>{renderNodes(node.content)}</li>;
      case "blockquote":
        return (
          <blockquote key={i} className="border-l-2 border-current/30 pl-3 opacity-90">
            {renderNodes(node.content)}
          </blockquote>
        );
      case "codeBlock":
        return (
          <pre
            key={i}
            className="overflow-x-auto rounded-md bg-current/10 p-2 font-mono text-xs whitespace-pre-wrap"
          >
            {renderNodes(node.content)}
          </pre>
        );
      default:
        // An unknown node still shows its text rather than vanishing.
        return node.content ? <span key={i}>{renderNodes(node.content)}</span> : null;
    }
  });
}

// Ends on a character that can end a URL: the full stop or comma after a link is the
// sentence's, not the link's.
const URL_IN_TEXT = /(https:\/\/[^\s<>"')]*[^\s<>"').,;:!?])/g;

/** Plain text with its line breaks kept and bare https links made clickable. */
function PlainText({ text }: { text: string }) {
  const parts = text.split(URL_IN_TEXT);
  return (
    <p className="whitespace-pre-wrap">
      {parts.map((part, i) =>
        i % 2 === 1 && safeHref(part) ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  );
}

/**
 * A message's body: the TipTap document a support agent wrote when there is
 * one (drawn as React, never as HTML), the plain `content` otherwise — its
 * text, then the files it carries as lines at its end (`splitAttachments`).
 */
export function SupportMessageContent({
  message,
  className,
}: {
  message: SupportMessage;
  className?: string;
}) {
  const rich = message.rich_content;
  const hasRich = rich?.type === "doc" && Array.isArray(rich.content) && rich.content.length > 0;
  const { text, attachments } = hasRich
    ? { text: "", attachments: [] }
    : splitAttachments(message.content);
  return (
    <div className={cn("space-y-1.5 text-sm leading-relaxed break-words", className)}>
      {hasRich ? renderNodes(rich.content) : text ? <PlainText text={text} /> : null}
      <MessageAttachments attachments={attachments} />
    </div>
  );
}
