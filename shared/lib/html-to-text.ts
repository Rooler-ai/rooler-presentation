/**
 * The visible text of an HTML string, for a preview or the clipboard.
 *
 * The markup is parsed into a separate, inert document (`DOMParser`): nothing in
 * it runs or loads. Assigning untrusted HTML to `innerHTML` of an element created
 * by the page's own document is NOT inert — `<img onerror>` fires even while the
 * element is detached — so never do that for external content (an email body).
 * Returns "" where there is no DOM (server render).
 */
export function htmlToPlainText(html: string | null | undefined): string {
  if (!html || typeof DOMParser === "undefined") return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, style, template, noscript").forEach((node) => node.remove());
  return doc.body?.textContent ?? "";
}
