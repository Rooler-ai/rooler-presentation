import type { JSONContent } from "@tiptap/react";

/**
 * Extracts plain text from a TipTap JSONContent document (used for previews and
 * clipboard copy of emails stored as rich JSON rather than HTML).
 */
export function renderEmailContent(content: JSONContent): string {
  const extractText = (node: JSONContent): string => {
    if (node.type === "text") return node.text || "";
    if (node.content) return node.content.map(extractText).join("");
    return "";
  };
  return extractText(content);
}
