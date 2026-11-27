"use client";

import DOMPurify from "dompurify";
import parse, { Element, type HTMLReactParserOptions } from "html-react-parser";
import { useMemo } from "react";

import { cn } from "@/shared/lib/cn";

const FORBID_TAGS = ["script", "style", "iframe", "form", "input", "object", "embed"];

/** Links in the article open in a new tab, without access to this page. */
const parserOptions: HTMLReactParserOptions = {
  replace: (node) => {
    if (node instanceof Element && node.name === "a") {
      node.attribs.target = "_blank";
      node.attribs.rel = "noopener noreferrer nofollow";
    }
    return undefined;
  },
};

/**
 * An advisory's `body_html`. The backend sanitizes it; it is sanitized again
 * here (DOMPurify, the email renderer's forbidden tags) and parsed into React
 * nodes — the inbox's way of showing server HTML. Nothing renders where
 * DOMPurify has no DOM (server render), so unsanitized markup never reaches the page.
 */
export function AdvisoryBodyHtml({ html, className }: { html: string; className?: string }) {
  const content = useMemo(() => {
    if (!DOMPurify.isSupported) return null;
    const safe = DOMPurify.sanitize(html, { FORBID_TAGS, FORBID_ATTR: ["style"] });
    return safe.trim() ? parse(safe, parserOptions) : null;
  }, [html]);
  if (!content) return null;
  return (
    <div
      className={cn(
        "text-sm leading-6 break-words text-label",
        "[&_a]:text-link [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_blockquote]:text-label-secondary",
        "[&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold",
        "[&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5",
        "[&_code]:rounded [&_code]:bg-surface-secondary [&_code]:px-1 [&_img]:max-w-full [&_img]:rounded-lg",
        "[&>*+*]:mt-3",
        className,
      )}
    >
      {content}
    </div>
  );
}
