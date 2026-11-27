"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import parse, {
  attributesToProps,
  domToReact,
  Element,
  type DOMNode,
  type HTMLReactParserOptions,
} from "html-react-parser";
import { ChevronUp, MoreHorizontal } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { Button } from "@/shared/ui/components/button";
import { cleanEmailHtml, type CleanedEmailContent } from "../lib/email-html-cleaner";
import { guardLinkAttribs } from "../lib/guard-email-links";

export interface EmailContentRendererProps {
  /** Raw HTML content from email */
  htmlBody: string;
  /** Additional CSS classes for the container */
  className?: string;
  /** Whether the message is outgoing (affects styling) */
  isOutgoing?: boolean;
  /** Custom label for the expand button */
  expandLabel?: string;
  /** Custom label for the collapse button */
  collapseLabel?: string;
  /**
   * Mail security flagged the message as malicious: links do not navigate —
   * a click asks first (the URL in full) and opens it in a new tab on confirm.
   */
  guardLinks?: boolean;
  /** The link confirm opened / closed — a host popover keeps itself open meanwhile. */
  onLinkConfirmOpenChange?: (open: boolean) => void;
}

/**
 * EmailContentRenderer - Renders email HTML with quoted content toggling
 *
 * This component:
 * 1. Parses email HTML to extract fresh content vs quoted/reply history
 * 2. Shows only fresh content by default
 * 3. Provides an ellipsis button (...) to expand/collapse quoted content
 * 4. Sanitizes all HTML to prevent XSS attacks
 *
 * Industry standard approach used by Gmail, Outlook, etc.
 */
export function EmailContentRenderer({
  htmlBody,
  className,
  isOutgoing = false,
  expandLabel = "Show quoted text",
  collapseLabel = "Hide quoted text",
  guardLinks = false,
  onLinkConfirmOpenChange,
}: EmailContentRendererProps) {
  // State for toggling quoted content visibility
  const [showQuoted, setShowQuoted] = useState(false);
  const { parseOptions, linkConfirm } = useGuardedLinks(guardLinks, onLinkConfirmOpenChange);

  // Parse and clean the email content (memoized for performance)
  const cleanedContent: CleanedEmailContent = useMemo(() => {
    return cleanEmailHtml(htmlBody);
  }, [htmlBody]);

  // Sanitize the content for safe rendering
  const sanitizedFreshContent = useMemo(() => {
    return DOMPurify.sanitize(cleanedContent.freshContent, {
      ADD_ATTR: ["target"], // Allow target="_blank" for links
      FORBID_TAGS: ["script", "style", "iframe", "form", "input"],
    });
  }, [cleanedContent.freshContent]);

  const sanitizedQuotedContent = useMemo(() => {
    if (!cleanedContent.quotedContent) return null;
    return DOMPurify.sanitize(cleanedContent.quotedContent, {
      ADD_ATTR: ["target"],
      FORBID_TAGS: ["script", "style", "iframe", "form", "input"],
    });
  }, [cleanedContent.quotedContent]);

  return (
    <div className={cn("email-content-renderer", className)}>
      {/* Fresh/New Content - Always visible */}
      <div className="prose prose-sm dark:prose-invert max-w-none email-content">
        {parse(sanitizedFreshContent, parseOptions)}
      </div>

      {/* Quoted Content Toggle */}
      {cleanedContent.hasQuotedContent && sanitizedQuotedContent && (
        <div className="mt-2">
          {/* Ellipsis Toggle Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowQuoted(!showQuoted)}
            className={cn(
              "h-6 px-2 text-xs gap-1 rounded-full",
              isOutgoing
                ? "text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/10"
                : "text-muted-foreground hover:text-foreground hover:bg-muted",
            )}
          >
            {showQuoted ? (
              <>
                <ChevronUp className="h-3 w-3" />
                {collapseLabel}
              </>
            ) : (
              <>
                <MoreHorizontal className="h-3 w-3" />
                {expandLabel}
              </>
            )}
          </Button>

          {/* Quoted Content - Togglable */}
          {showQuoted && (
            <div
              className={cn(
                "mt-2 pt-2 border-t",
                isOutgoing ? "border-primary-foreground/20" : "border-border",
                "prose prose-sm dark:prose-invert max-w-none",
                "opacity-70 email-quoted-content",
              )}
            >
              {parse(sanitizedQuotedContent, parseOptions)}
            </div>
          )}
        </div>
      )}
      {linkConfirm}
    </div>
  );
}

/**
 * The parser options that turn every `<a href>` inert (see `guardLinkAttribs`)
 * plus the confirm that opens the URL. Off = no options, the body renders as before.
 */
function useGuardedLinks(enabled: boolean, onOpenChange?: (open: boolean) => void) {
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  });

  const parseOptions = useMemo<HTMLReactParserOptions | undefined>(() => {
    if (!enabled) return undefined;
    const ask = (url: string) => {
      setPendingUrl(url);
      onOpenChangeRef.current?.(true);
    };
    const options: HTMLReactParserOptions = {
      replace(node) {
        if (!(node instanceof Element) || node.name !== "a") return undefined;
        const guarded = guardLinkAttribs(node.attribs);
        if (!guarded) return undefined;
        const { url } = guarded;
        const props = attributesToProps(guarded.attribs);
        const children = domToReact(node.children as DOMNode[], options);
        if (!url) {
          return (
            <span {...props} title="Link disabled">
              {children}
            </span>
          );
        }
        return (
          <span
            {...props}
            role="link"
            tabIndex={0}
            title={`Link disabled: ${url}`}
            className={cn(props.className as string | undefined, "cursor-pointer underline")}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              ask(url);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              ask(url);
            }}
          >
            {children}
          </span>
        );
      },
    };
    return options;
  }, [enabled]);

  const close = () => {
    setPendingUrl(null);
    onOpenChangeRef.current?.(false);
  };

  const linkConfirm = enabled ? (
    // A portal's events still bubble through the React tree — keep a
    // right-click inside the confirm from opening the message's context menu.
    <div className="contents" onContextMenu={(event) => event.stopPropagation()}>
      <ConfirmDialog
        open={pendingUrl !== null}
        onOpenChange={(open) => {
          if (!open) close();
        }}
        title="Open this link?"
        description={
          <>
            Mail security flagged this message as malicious. Only open the link if you are sure the
            sender is genuine:
            <span className="mt-2 block break-all text-label">{pendingUrl}</span>
          </>
        }
        confirmLabel="Open link"
        onConfirm={() => {
          if (pendingUrl) window.open(pendingUrl, "_blank", "noopener,noreferrer");
          close();
        }}
      />
    </div>
  ) : null;

  return { parseOptions, linkConfirm };
}

/**
 * Lightweight version that just shows ellipsis without full parsing
 * Use this when you want minimal overhead and simple expand behavior
 */
export function SimpleEmailContentRenderer({
  htmlBody,
  className,
  isOutgoing = false,
}: Omit<EmailContentRendererProps, "expandLabel" | "collapseLabel">) {
  const [expanded, setExpanded] = useState(false);

  // Simple check for quoted content indicators
  const hasQuotedIndicators = useMemo(() => {
    const lower = htmlBody.toLowerCase();
    return (
      lower.includes("blockquote") ||
      lower.includes("divrplyfwdmsg") ||
      lower.includes("gmail_quote") ||
      lower.includes("wrote:")
    );
  }, [htmlBody]);

  // Sanitize the content
  const sanitizedContent = useMemo(() => {
    return DOMPurify.sanitize(htmlBody, {
      ADD_ATTR: ["target"],
      FORBID_TAGS: ["script", "style", "iframe", "form", "input"],
    });
  }, [htmlBody]);

  // If no quoted indicators or expanded, show full content
  if (!hasQuotedIndicators || expanded) {
    return (
      <div className={cn("email-content-renderer", className)}>
        <div
          className="prose prose-sm dark:prose-invert max-w-none email-content"
          style={!expanded && hasQuotedIndicators ? {} : undefined}
        >
          {parse(sanitizedContent)}
        </div>
        {hasQuotedIndicators && expanded && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded(false)}
            className={cn(
              "h-6 px-2 text-xs gap-1 mt-2",
              isOutgoing
                ? "text-primary-foreground/70 hover:text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <ChevronUp className="h-3 w-3" />
            Collapse
          </Button>
        )}
      </div>
    );
  }

  // Apply CSS to hide quoted content via styling
  const collapsedQuotedCss = `
        .email-content-collapsed blockquote,
        .email-content-collapsed .gmail_quote,
        .email-content-collapsed .gmail_extra,
        .email-content-collapsed #divRplyFwdMsg,
        .email-content-collapsed [id^="divRply"],
        .email-content-collapsed .yahoo_quoted,
        .email-content-collapsed .moz-cite-prefix {
          display: none !important;
        }
      `;

  return (
    <div className={cn("email-content-renderer", className)}>
      <style dangerouslySetInnerHTML={{ __html: collapsedQuotedCss }} />
      <div className="prose prose-sm dark:prose-invert max-w-none email-content email-content-collapsed">
        {parse(sanitizedContent)}
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setExpanded(true)}
        className={cn(
          "h-6 px-2 text-xs gap-1 mt-2",
          isOutgoing
            ? "text-primary-foreground/70 hover:text-primary-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <MoreHorizontal className="h-3 w-3" />
        Show quoted text
      </Button>
    </div>
  );
}
