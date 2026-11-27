import { defaultUrlTransform, type Options as MarkdownOptions } from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";

/**
 * What a chat message may render. Telegram text arrives with inline HTML
 * (`<b>`, `<u>`, `<a>`…), so raw HTML is parsed — and then sanitized: the text
 * is written by people outside the company, and unsanitized `rehype-raw` output
 * lets `<img onerror>`, `<iframe>` or a `javascript:` link run in the app.
 * GitHub's allowlist, plus Telegram's own `tg://` links.
 */
const CHAT_MESSAGE_SCHEMA: SanitizeSchema = {
  ...defaultSchema,
  protocols: {
    ...defaultSchema.protocols,
    href: [...(defaultSchema.protocols?.href ?? []), "tg"],
  },
};

/** `rehypePlugins` of every chat message's markdown: raw HTML, then the sanitizer. Order matters. */
export const CHAT_MESSAGE_REHYPE_PLUGINS: NonNullable<MarkdownOptions["rehypePlugins"]> = [
  rehypeRaw,
  [rehypeSanitize, CHAT_MESSAGE_SCHEMA],
];

/**
 * `urlTransform` of a chat message: react-markdown's own safe-protocol filter,
 * plus `tg://` — without it the filter empties every Telegram deep link.
 */
export const chatMessageUrlTransform = (url: string): string =>
  /^tg:\/\//i.test(url) ? url : defaultUrlTransform(url);
