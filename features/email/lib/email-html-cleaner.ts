/**
 * Email HTML Cleaner Utility
 *
 * Handles the "Email Reply Parsing" / "Quoted Text Stripping" problem.
 * Since every email client (Outlook, Gmail, Apple Mail) structures HTML differently,
 * this utility extracts the "fresh" message content and separates quoted/reply history.
 *
 * Strategy:
 * 1. Find and separate reply history (blockquotes, divRplyFwdMsg, "On ... wrote:")
 * 2. Find and separate signatures
 * 3. Return both clean content and quoted content for togglable display
 */

import { breadcrumb, logger } from "@/shared/lib";

export interface CleanedEmailContent {
  /** The fresh/new message content (cleaned HTML) */
  freshContent: string;
  /** The quoted/reply history content (if any) */
  quotedContent: string | null;
  /** Whether there is quoted content to show */
  hasQuotedContent: boolean;
}

/**
 * Selectors for elements that are typically "clutter" in email replies
 * These match common patterns from Outlook, Gmail, Apple Mail, etc.
 */
const CLUTTER_SELECTORS = [
  'blockquote[type="cite"]', // Standard quoted text
  "blockquote.gmail_quote", // Gmail quoted replies
  ".gmail_quote", // Gmail quote wrapper
  ".gmail_extra", // Gmail extra content
  ".front-blockquote", // Custom blockquote class
  "#divRplyFwdMsg", // Outlook reply/forward wrapper
  "#Signature", // Outlook Signature ID
  "#signature", // lowercase signature
  ".front-signature", // Custom signature class
  ".email-signature", // Common signature class
  '[data-smartmail="gmail_signature"]', // Gmail signature
  ".fai5rxcm", // Outlook-specific wrapper class
  'div[id^="appendonsend"]', // Outlook append on send
  'div[id^="divRply"]', // Outlook reply divs
  'div[name="quote"]', // Generic quote name
  ".moz-cite-prefix", // Mozilla/Thunderbird citation
  ".yahoo_quoted", // Yahoo quoted content
];

/**
 * Selectors for horizontal rules that often precede reply content
 */
const HR_SELECTORS = ["hr", "hr[style]"];

/**
 * Regex patterns to detect "On ... wrote:" or "From: ... Sent:" lines
 * These mark the start of reply history in plain text
 */
const REPLY_HEADER_PATTERNS = [
  // "On Monday, Jan 1, 2024 at 10:00 AM John <john@email.com> wrote:"
  /On\s+\w+,?\s+\w+\s+\d{1,2},?\s+\d{4}/i,
  // "On Saturday, November 22, 2025 at 3:45 PM..."
  /On\s+(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/i,
  // "On Mon, Nov 22, 2024..."
  /On\s+(Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s+/i,
  // Generic "On ... wrote:"
  /On\s+.+\s+wrote:/i,
  // "--- Original Message ---"
  /-{3,}\s*Original Message\s*-{3,}/i,
  // "-----Original Message-----"
  /-+\s*Original\s*Message\s*-+/i,
  // Long underscores (signature separator) - 3 or more underscores
  /_{3,}/,
  // Long dashes (common separator) - 5 or more
  /-{5,}/,
];

/**
 * Patterns that indicate the START of a quoted email reply header block
 * These typically appear as: From: ... \n Sent: ... \n To: ... \n Subject: ...
 * We need to detect when "From:" is followed by "Sent:" (not just any "From:")
 */
const REPLY_BLOCK_START_PATTERNS = [
  // "From: Name <email>" followed by "Sent:" on next line - Outlook style
  /From:\s*[^<\n]*(?:<[^>]+>)?\s*\n\s*Sent:/i,
  // "From: email" followed by "Sent:"
  /From:\s*\S+@\S+[^\n]*\n\s*Sent:/i,
  // Just "From:" at start of line followed eventually by "Sent:" and "To:" and "Subject:"
  /From:[^\n]+\n[^\n]*Sent:[^\n]+\n[^\n]*To:[^\n]+\n[^\n]*Subject:/is,
];

/**
 * `querySelectorAll` throws on a selector the browser cannot parse. The
 * selector lists above are static, so a throw is a typo in this file — leave a
 * trail and skip that selector rather than losing the whole message.
 */
function querySelectorAllSafe(root: Element, selector: string): Element[] {
  try {
    return Array.from(root.querySelectorAll(selector));
  } catch {
    breadcrumb("email.html-cleaner", "selector skipped", { selector }, "warning");
    return [];
  }
}

/**
 * Check if text contains a reply block header (From/Sent/To/Subject pattern)
 */
function containsReplyBlockHeader(text: string): boolean {
  return REPLY_BLOCK_START_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Check if a text node contains a reply header pattern
 */
function containsReplyHeader(text: string): boolean {
  return REPLY_HEADER_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Clean email HTML content, separating fresh content from quoted replies
 *
 * @param htmlContent - Raw HTML content from email
 * @returns CleanedEmailContent with fresh and quoted content separated
 */
export function cleanEmailHtml(htmlContent: string): CleanedEmailContent {
  // Handle empty or null content
  if (!htmlContent || htmlContent.trim() === "") {
    return {
      freshContent: "",
      quotedContent: null,
      hasQuotedContent: false,
    };
  }

  // Check if we're in a browser environment
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    // Server-side: return as-is (client will handle parsing)
    return {
      freshContent: htmlContent,
      quotedContent: null,
      hasQuotedContent: false,
    };
  }

  try {
    // Parse the HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, "text/html");
    const body = doc.body;

    // FIRST: Check for From:/Sent:/To:/Subject: reply block pattern in full text
    // This is the most reliable way to detect Outlook-style reply headers
    const fullText = body.innerText || body.textContent || "";

    // Look for the reply block pattern and find its position
    let replyBlockMatch: RegExpMatchArray | null = null;
    for (const pattern of REPLY_BLOCK_START_PATTERNS) {
      replyBlockMatch = fullText.match(pattern);
      if (replyBlockMatch) break;
    }

    // If we found a reply block, we need to find the DOM element containing it
    if (replyBlockMatch && replyBlockMatch.index !== undefined) {
      // Find "From:" text that starts the reply block
      const fromMatch = fullText.slice(replyBlockMatch.index).match(/^From:/i);
      if (fromMatch) {
        // Walk through all elements to find the one containing "From:" at the reply position
        const allElements = body.querySelectorAll("*");
        let foundReplyStart = false;

        for (const el of allElements) {
          const elText = el.textContent || "";
          // Check if this element contains the start of a From:/Sent: block
          if (!foundReplyStart && containsReplyBlockHeader(elText)) {
            // This element and everything after should be quoted
            foundReplyStart = true;

            // Collect this element and all following siblings
            let current: Element | null = el;
            const elementsToRemove: Element[] = [];

            while (current) {
              elementsToRemove.push(current);
              current = current.nextElementSibling;
            }

            // Also collect parent's following siblings if we're nested
            let parent = el.parentElement;
            while (parent && parent !== body) {
              let sibling = parent.nextElementSibling;
              while (sibling) {
                elementsToRemove.push(sibling);
                sibling = sibling.nextElementSibling;
              }
              parent = parent.parentElement;
            }

            // Remove all collected elements
            elementsToRemove.forEach((elem) => {
              if (elem.parentNode) {
                elem.remove();
              }
            });

            break;
          }
        }
      }
    }

    // Collect quoted content before removing
    const quotedElements: Element[] = [];

    // Find and collect clutter elements
    CLUTTER_SELECTORS.forEach((selector) => {
      querySelectorAllSafe(body, selector).forEach((el) =>
        quotedElements.push(el.cloneNode(true) as Element),
      );
    });

    // Find HR elements that likely precede reply content
    HR_SELECTORS.forEach((selector) => {
      querySelectorAllSafe(body, selector).forEach((hr) => {
        // Check if the HR has siblings after it (likely reply content)
        let sibling = hr.nextElementSibling;
        while (sibling) {
          quotedElements.push(sibling.cloneNode(true) as Element);
          sibling = sibling.nextElementSibling;
        }
      });
    });

    // Now remove clutter from the main body
    CLUTTER_SELECTORS.forEach((selector) => {
      querySelectorAllSafe(body, selector).forEach((el) => el.remove());
    });

    // Remove HR elements and everything after them
    HR_SELECTORS.forEach((selector) => {
      querySelectorAllSafe(body, selector).forEach((hr) => {
        // Remove all siblings after the HR
        while (hr.nextElementSibling) {
          hr.nextElementSibling.remove();
        }
        hr.remove();
      });
    });

    // Walk through text nodes to find "On ... wrote:" patterns
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, null);
    let node: Node | null;
    const nodesToRemove: Node[] = [];
    let foundCutPoint = false;

    while ((node = walker.nextNode())) {
      if (foundCutPoint) {
        // After cut point, mark for removal
        nodesToRemove.push(node);
        continue;
      }

      // Check if this text node marks the start of reply history
      const text = node.textContent || "";
      if (containsReplyHeader(text)) {
        foundCutPoint = true;
        // Store this and following content as quoted
        if (node.parentNode) {
          quotedElements.push(node.parentNode.cloneNode(true) as Element);
        }
        nodesToRemove.push(node);
      }
    }

    // Remove marked nodes and their empty parent containers
    nodesToRemove.forEach((node) => {
      const parent = node.parentNode;
      if (parent) {
        parent.removeChild(node);
        // If parent is now empty, remove it too
        if (parent.childNodes.length === 0 && parent !== body) {
          parent.parentNode?.removeChild(parent);
        }
      }
    });

    // Clean up empty elements
    const emptyElements = body.querySelectorAll("div:empty, p:empty, span:empty");
    emptyElements.forEach((el) => {
      // Don't remove if it has meaningful attributes (like br)
      if (!el.hasAttribute("style") || el.innerHTML.trim() === "") {
        el.remove();
      }
    });

    // Build quoted content HTML
    let quotedHtml = "";
    if (quotedElements.length > 0) {
      const quotedWrapper = document.createElement("div");
      quotedElements.forEach((el) => quotedWrapper.appendChild(el));
      quotedHtml = quotedWrapper.innerHTML;
    }

    // Get cleaned fresh content
    const freshContent = body.innerHTML.trim();

    return {
      freshContent: freshContent || htmlContent, // Fallback to original if empty
      quotedContent: quotedHtml || null,
      hasQuotedContent: quotedHtml.length > 0,
    };
  } catch (error) {
    // DOMParser / tree-walking should never throw on a string — worth an event,
    // but never the HTML itself (customer mail). The caller gets the raw content.
    logger.captureException(error, {
      source: "email-html-cleaner/cleanEmailHtml",
      htmlLength: htmlContent.length,
    });
    return {
      freshContent: htmlContent,
      quotedContent: null,
      hasQuotedContent: false,
    };
  }
}

/**
 * Lightweight check to see if email likely has quoted content
 * (without full parsing - useful for quick checks)
 */
export function hasLikelyQuotedContent(htmlContent: string): boolean {
  if (!htmlContent) return false;

  const lowerContent = htmlContent.toLowerCase();

  // Quick string checks for common patterns
  const quickChecks = [
    "blockquote",
    "divrplyfwdmsg",
    "gmail_quote",
    "original message",
    "wrote:",
    "from:", // "From: Paul Taylor <paul@..."
    "on monday", // "On Monday, ..."
    "on tuesday",
    "on wednesday",
    "on thursday",
    "on friday",
    "on saturday",
    "on sunday",
    "on mon,", // "On Mon, Nov 22..."
    "on tue,",
    "on wed,",
    "on thu,",
    "on fri,",
    "on sat,",
    "on sun,",
  ];

  return quickChecks.some((check) => lowerContent.includes(check));
}
