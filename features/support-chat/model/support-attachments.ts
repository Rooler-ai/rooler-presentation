import { plainTextOf } from "../lib/plain-text";
import { httpsUrl } from "../lib/safe-url";

/**
 * Files on a support message (BAC-528). PostHog's `sendMessage` takes text
 * only, so a file is uploaded to the backend (`POST /support/attachments`,
 * one per request) and travels as a line at the end of the message:
 *
 *     The totals look wrong, see the screenshot.
 *
 *     📎 q3-totals.png (120KB): https://…/public/support/attachments/<token>
 *
 * The support agent, who is not logged in to Rooler, opens the link from the
 * PostHog inbox (it lives 90 days); the chat reads the same lines back into
 * file chips.
 */

/**
 * The limits of `POST /support/attachments` — the user-reports service's
 * (413 / 415 / 422 past them). The backend takes one file per request and
 * rate-limits uploads; how many files a message may carry is this rule.
 */
export const SUPPORT_ATTACHMENT_MAX_FILES = 5;
export const SUPPORT_ATTACHMENT_MAX_FILE_MB = 25;
export const SUPPORT_ATTACHMENT_ACCEPT =
  "image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,video/quicktime,.txt,.log,.json,.pdf";

export interface SupportAttachment {
  name: string;
  /** As it is written in the message: "120KB". */
  size: string;
  url: string;
}

const MARK = "📎";

/** `📎 <name> (<size>): <https url>` — the name may hold brackets of its own. */
const ATTACHMENT_LINE = /^📎 (.+) \(([^()]+)\): (\S+)$/u;

const lineOf = ({ name, size, url }: SupportAttachment): string =>
  `${MARK} ${name} (${size}): ${url}`;

/** The text PostHog gets: the message, a blank line, one line per file. */
export function withAttachments(text: string, attachments: readonly SupportAttachment[]): string {
  const body = text.trim();
  if (attachments.length === 0) return body;
  const trailer = attachments.map(lineOf).join("\n");
  return body ? `${body}\n\n${trailer}` : trailer;
}

/**
 * A message split back into its text and its files: the run of attachment
 * lines at its very END. A line like that in the middle of a message is text,
 * and so is one whose link is not https.
 */
export function splitAttachments(content: string): {
  text: string;
  attachments: SupportAttachment[];
} {
  const lines = content.trimEnd().split("\n");
  const attachments: SupportAttachment[] = [];
  while (lines.length > 0) {
    const match = ATTACHMENT_LINE.exec((lines.at(-1) ?? "").trim());
    const url = match ? httpsUrl(match[3]) : null;
    if (!match?.[1] || !match[2] || !url) break;
    attachments.unshift({ name: match[1], size: match[2], url });
    lines.pop();
  }
  if (attachments.length === 0) return { text: content, attachments };
  return { text: lines.join("\n").trimEnd(), attachments };
}

/**
 * One line for the conversation list. The list's preview may be cut short by
 * the API, so this does not insist on whole attachment lines: the text before
 * them, or — for a message that was only files — what was attached. The text
 * is a team reply's Markdown fallback as often as not, so it is read as plain
 * text (`plainTextOf`): the list shows words, not `**` and backticks.
 */
export function previewOf(content: string | null | undefined): string {
  const lines = (content ?? "").trim().split("\n");
  let files = 0;
  let onlyName: string | null = null;
  while (lines.length > 0 && (lines.at(-1) ?? "").trim().startsWith(`${MARK} `)) {
    const match = ATTACHMENT_LINE.exec((lines.at(-1) ?? "").trim());
    onlyName = match?.[1] ?? null;
    files += 1;
    lines.pop();
  }
  const text = plainTextOf(lines.join("\n")).replace(/\s+/g, " ").trim();
  if (text || files === 0) return text;
  return files === 1 && onlyName
    ? `${MARK} ${onlyName}`
    : `${MARK} ${files} ${files === 1 ? "file" : "files"}`;
}
