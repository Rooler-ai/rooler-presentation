/**
 * Telegram allows editing messages within 48 hours of sending
 */
const TELEGRAM_EDIT_WINDOW_HOURS = 48;

/**
 * Check if a message is within the editable time window (48 hours for Telegram).
 * Accepts an ISO string, a unix-seconds number, or a Date.
 */
export function isWithinTelegramEditWindow(messageDate: string | number | Date): boolean {
  const date =
    messageDate instanceof Date
      ? messageDate
      : typeof messageDate === "string"
        ? new Date(messageDate)
        : new Date(messageDate * 1000);
  const diffHours = (Date.now() - date.getTime()) / (1000 * 60 * 60);
  return diffHours <= TELEGRAM_EDIT_WINDOW_HOURS;
}

/**
 * Converts TipTap/ProseMirror HTML to Telegram-compatible format.
 * Telegram HTML doesn't support <p> tags, and <br> handling is inconsistent.
 * This converts the HTML to plain text with preserved newlines, keeping only
 * Telegram-supported formatting tags: <b>, <i>, <u>, <s>, <code>, <pre>, <a>
 */
export function convertEditorHtmlToTelegram(html: string): string {
  if (!html) return "";

  let result = html;

  // Convert <br> to newlines first
  result = result.replace(/<br\s*\/?>/gi, "\n");

  // Convert </p><p> to double newline (paragraph break)
  result = result.replace(/<\/p>\s*<p[^>]*>/gi, "\n\n");

  // Remove opening <p> tags
  result = result.replace(/<p[^>]*>/gi, "");

  // Convert closing </p> to newline
  result = result.replace(/<\/p>/gi, "\n");

  // Clean up multiple consecutive newlines (max 2)
  result = result.replace(/\n{3,}/g, "\n\n");

  // Trim trailing newlines
  result = result.replace(/\n+$/, "");

  return result;
}
