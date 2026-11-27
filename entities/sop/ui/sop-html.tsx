"use client";

import DOMPurify from "dompurify";
import parse, {
  Element,
  domToReact,
  htmlToDOM,
  type HTMLReactParserOptions,
} from "html-react-parser";
import { useMemo, type ReactNode } from "react";

import { resolveApiUrl } from "@/shared/api/resolve-api-url";
import { cn } from "@/shared/lib/cn";

import { outlineSopDocument, type SopSection } from "../lib/document-outline";

const FORBID_TAGS = ["script", "style", "iframe", "form", "input", "object", "embed"];

/** A Rooler file path (`/api/v1/…`) — served by the API host, not the app's. */
const isApiPath = (url: string | undefined): url is string => Boolean(url?.startsWith("/api/v1/"));

/**
 * Pictures and links that point at Rooler files are resolved against the API
 * host; links leaving the app open in a new tab without access to this page.
 * `mailto:` and in-page links stay as they are.
 */
const parserOptions: HTMLReactParserOptions = {
  replace: (node) => {
    if (!(node instanceof Element)) return undefined;
    if (node.name === "img" && isApiPath(node.attribs.src)) {
      node.attribs.src = resolveApiUrl(node.attribs.src);
    }
    if (node.name === "a") {
      const href = node.attribs.href ?? "";
      if (isApiPath(href)) node.attribs.href = resolveApiUrl(href);
      if (isApiPath(href) || /^https?:\/\//i.test(href)) {
        node.attribs.target = "_blank";
        node.attribs.rel = "noopener noreferrer nofollow";
      }
    }
    return undefined;
  },
};

/**
 * The reading typography of an SOP. The two rule blocks the backend renders
 * (`<section class="sop-federal-rule|sop-company-policy" data-block-id>` with
 * a `<p class="sop-rule-label">` first) are boxed apart from the prose —
 * federal rules blue, company policy violet — and a live value
 * (`<span class="sop-live-value" data-live-value>`) reads as a filled chip.
 */
const SOP_HTML_CLASS = [
  "text-sm leading-6 break-words text-label",
  "[&>*+*]:mt-3 [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5",
  "[&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_h4]:text-sm [&_h4]:font-semibold",
  "[&_h1]:mt-6 [&_h2]:mt-5 [&_h3]:mt-4 [&_h4]:mt-4 [&>*:first-child]:mt-0",
  "[&_a]:text-link [&_a]:underline [&_strong]:font-semibold [&_hr]:border-line",
  "[&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_blockquote]:text-label-secondary",
  "[&_code]:rounded [&_code]:bg-surface-secondary [&_code]:px-1 [&_img]:max-w-full [&_img]:rounded-lg",
  "[&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-line [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-line [&_th]:bg-surface-secondary [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-medium",
  // Rule blocks: a tinted box with a coloured left edge, their label small caps above.
  "[&_.sop-federal-rule]:rounded-xl [&_.sop-federal-rule]:border-l-4 [&_.sop-federal-rule]:border-accent-blue [&_.sop-federal-rule]:bg-accent-blue/5 [&_.sop-federal-rule]:px-4 [&_.sop-federal-rule]:py-3",
  "[&_.sop-company-policy]:rounded-xl [&_.sop-company-policy]:border-l-4 [&_.sop-company-policy]:border-accent-violet [&_.sop-company-policy]:bg-accent-violet/5 [&_.sop-company-policy]:px-4 [&_.sop-company-policy]:py-3",
  "[&_section>*+*]:mt-2",
  "[&_.sop-rule-label]:text-xs [&_.sop-rule-label]:font-semibold [&_.sop-rule-label]:tracking-wide [&_.sop-rule-label]:uppercase",
  "[&_.sop-federal-rule_.sop-rule-label]:text-accent-blue [&_.sop-company-policy_.sop-rule-label]:text-accent-violet",
  "[&_.sop-live-value]:rounded-md [&_.sop-live-value]:bg-surface-tertiary [&_.sop-live-value]:px-1 [&_.sop-live-value]:py-px [&_.sop-live-value]:font-medium",
].join(" ");

/**
 * The Read tab's typography (Figma 7681:119843): 14/18 secondary prose, 18px
 * section headings in the label colour, 12px between blocks and 20px above a
 * heading. A blockquote and the two rule blocks read as a grey callout with a
 * short accent bar — a blockquote orange, a federal rule blue, company policy
 * violet, the rule's label small caps above its text. Anchored headings stop
 * 24px under the top when scrolled to.
 */
const SOP_DOCUMENT_CLASS = [
  "text-sm/[18px] break-words text-label-secondary",
  "[&>*+*]:mt-3 [&>:is(h1,h2,h3,h4)]:mt-5 [&>*:first-child]:mt-0 [&_[id]]:scroll-mt-6",
  "[&_:is(h1,h2,h3,h4)]:font-semibold [&_:is(h1,h2,h3,h4)]:text-label",
  "[&_h1]:text-xl/7 [&_h2]:text-lg/6 [&_h3]:text-base/6 [&_h4]:text-sm/5",
  "[&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_li+li]:mt-2 [&_li>*+*]:mt-2",
  "[&_ul>li]:marker:text-label-tertiary [&_ol>li]:marker:font-semibold [&_ol>li]:marker:text-label",
  "[&_strong]:font-semibold [&_strong]:text-label [&_a]:text-link [&_a]:underline [&_hr]:border-line",
  "[&_code]:rounded [&_code]:bg-surface-secondary [&_code]:px-1 [&_img]:max-w-full [&_img]:rounded-lg",
  "[&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-line [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-line [&_th]:bg-surface-secondary [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-medium [&_th]:text-label",
  // Callouts: a grey card, 27px of left padding for the 3×18px accent bar at 12px.
  "[&_:is(blockquote,section)]:relative [&_:is(blockquote,section)]:rounded-xl [&_:is(blockquote,section)]:border [&_:is(blockquote,section)]:border-line [&_:is(blockquote,section)]:bg-surface-card [&_:is(blockquote,section)]:py-3 [&_:is(blockquote,section)]:pr-4 [&_:is(blockquote,section)]:pl-[27px] [&_:is(blockquote,section)]:text-label",
  "[&_:is(blockquote,section)]:before:absolute [&_:is(blockquote,section)]:before:top-3 [&_:is(blockquote,section)]:before:left-3 [&_:is(blockquote,section)]:before:h-[18px] [&_:is(blockquote,section)]:before:w-[3px] [&_:is(blockquote,section)]:before:rounded-[2px] [&_:is(blockquote,section)]:before:content-['']",
  "[&_blockquote]:before:bg-accent-orange [&_.sop-federal-rule]:before:bg-accent-blue [&_.sop-company-policy]:before:bg-accent-violet",
  "[&_:is(blockquote,section)>*+*]:mt-2",
  "[&_.sop-rule-label]:text-xs [&_.sop-rule-label]:font-semibold [&_.sop-rule-label]:tracking-wide [&_.sop-rule-label]:uppercase",
  "[&_.sop-federal-rule_.sop-rule-label]:text-accent-blue [&_.sop-company-policy_.sop-rule-label]:text-accent-violet",
  "[&_.sop-live-value]:rounded-md [&_.sop-live-value]:bg-surface-tertiary [&_.sop-live-value]:px-1 [&_.sop-live-value]:py-px [&_.sop-live-value]:font-medium [&_.sop-live-value]:text-label",
].join(" ");

/** The HTML as it may reach the page; `null` when empty or where DOMPurify has no DOM (server render). */
function sanitizeSopHtml(html: string | null | undefined): string | null {
  if (!html || !DOMPurify.isSupported) return null;
  const safe = DOMPurify.sanitize(html, { FORBID_TAGS, FORBID_ATTR: ["style"] });
  return safe.trim() ? safe : null;
}

export interface SopHtmlProps {
  /** Server-rendered SOP HTML: `current_html`, a version's `html`, a diff block's `before_html` / `after_html`. */
  html: string | null | undefined;
  className?: string;
  /** Rendered when the HTML is empty (or cannot be sanitized on the server render). */
  fallback?: React.ReactNode;
  /** `document` — the Read tab's typography (a version's blocks in the History tab). */
  variant?: "default" | "document";
}

/**
 * An SOP's server HTML, read-only. The backend renders it from TipTap JSON it
 * already restricts; it is sanitized again here (DOMPurify, the advisory
 * body's forbidden tags, no inline styles) and parsed into React nodes.
 * `class` and `data-*` survive, so `data-block-id` / `data-live-value` and the
 * `sop-*` classes reach the page (block anchors for comments and diffs, live
 * values). Nothing renders where DOMPurify has no DOM (server render).
 */
export function SopHtml({ html, className, fallback = null, variant = "default" }: SopHtmlProps) {
  const content = useMemo(() => {
    const safe = sanitizeSopHtml(html);
    return safe ? parse(safe, parserOptions) : null;
  }, [html]);
  if (!content) return <>{fallback}</>;
  return (
    <div className={cn(variant === "document" ? SOP_DOCUMENT_CLASS : SOP_HTML_CLASS, className)}>
      {content}
    </div>
  );
}

/** {@link useSopDocument}'s answer. */
export interface SopDocument {
  /** The text's opening `<h1>`, to stand above it as the document's title. */
  title: string | null;
  /** The text's section headings, each with the anchor id its heading now carries. */
  sections: SopSection[];
  /** The rest of the text, for {@link SopDocumentBody}; `null` when there is none. */
  content: ReactNode | null;
}

const NO_DOCUMENT: SopDocument = { title: null, sections: [], content: null };

/**
 * An SOP's server HTML as a document to read (the Read tab): sanitized like
 * {@link SopHtml}, its opening `<h1>` taken out as the title, its section
 * headings anchored for "On this page" (`outlineSopDocument`).
 */
export function useSopDocument(html: string | null | undefined): SopDocument {
  return useMemo(() => {
    const safe = sanitizeSopHtml(html);
    if (!safe) return NO_DOCUMENT;
    const { title, nodes, sections } = outlineSopDocument(htmlToDOM(safe));
    const hasBody = nodes.some((node) => node.type !== "text" || String(node.data).trim());
    return { title, sections, content: hasBody ? domToReact(nodes, parserOptions) : null };
  }, [html]);
}

/** The body of a {@link useSopDocument} in the Read tab's typography. */
export function SopDocumentBody({
  content,
  className,
}: {
  content: ReactNode;
  className?: string;
}) {
  return <div className={cn(SOP_DOCUMENT_CLASS, className)}>{content}</div>;
}
