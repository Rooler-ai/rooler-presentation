/**
 * A support message as plain text — for the one-line preview in the list of
 * conversations and for what a screen reader is told. PostHog keeps a team
 * reply twice: as rich text, which the thread draws, and as a Markdown
 * fallback (`***all*** \`good\``). A ticket's `last_message` is that fallback,
 * and PostHog's own widget strips it for its list the same way.
 *
 * Only what is unmistakably formatting goes. A customer's own message is plain
 * text and comes through here too, so `2*3*4`, `snake_case` and `a < b` stay
 * as they were typed — which is why emphasis must hug whole words, and why no
 * angle bracket is touched (React draws the text as text).
 */

/** `\*` in Markdown is a plain `*`: held aside in the private-use range while the rest is stripped. */
const ESCAPED = /\\([\\`*_{}[\]()#+\-.!~>|])/g;
const HELD = 0xe000;
const HELD_RANGE = /[-]/g;

/** `*`, `**` or `***` around whole words. */
const STARS = /(^|[^\p{L}\p{N}*])(\*{1,3})(?=[^\s*])([^*\n]*?[^\s*])\2(?![\p{L}\p{N}*])/gmu;
/** The same with underscores — never inside a word (`snake_case`). */
const UNDERSCORES = /(^|[^\p{L}\p{N}_])(_{1,3})(?=[^\s_])([^_\n]*?[^\s_])\2(?![\p{L}\p{N}_])/gmu;

export function plainTextOf(markdown: string): string {
  let text = markdown
    .replace(ESCAPED, (_, char: string) => String.fromCharCode(HELD + char.charCodeAt(0)))
    // Code keeps its text and loses its fence, with the language named on it.
    .replace(/```(?:[^\n`]*\n)?([\s\S]*?)```/g, "$1")
    .replace(/(`+)(?!`)([^\n]*?[^`\n])\1(?!`)/g, (_, _ticks: string, code: string) => code.trim())
    // An image is its description, a link its text.
    .replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/g, "$1")
    .replace(/<(https?:\/\/[^>\s]+)>/g, "$1")
    .replace(/<br\s*\/?>/gi, "\n")
    // What opens a line: a rule, a heading, a quote, a list item (a checkbox with it).
    .replace(/^[ \t]{0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm, "")
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]{0,3}(?:>[ \t]?)+/gm, "")
    .replace(/^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/gm, "");

  // Emphasis from the inside out: `**bold *both* bold**` takes two passes.
  for (let pass = 0; pass < 3; pass += 1) {
    const stripped = text
      .replace(STARS, "$1$3")
      .replace(UNDERSCORES, "$1$3")
      .replace(/~~(?=\S)([^~\n]*?\S)~~/g, "$1");
    if (stripped === text) break;
    text = stripped;
  }

  return (
    text
      // What a cut-off preview leaves behind: a marker whose other half is gone.
      .replace(/\*{2,}|`{3,}|~~/g, "")
      .replace(HELD_RANGE, (held) => String.fromCharCode(held.charCodeAt(0) - HELD))
      .trim()
  );
}
