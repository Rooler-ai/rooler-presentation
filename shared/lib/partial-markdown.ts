/** Paired markers that render as literal text while only one half is present. */
const PAIRED = ["**", "__", "`", "*", "_"] as const;

/**
 * Makes a prefix of a markdown string safe to render on its own — what a
 * word-by-word reveal (the AI Insights typewriter) hands to the renderer on
 * every frame.
 *
 * Two kinds of half-written syntax are dropped:
 * - an emphasis / code marker whose closing half has not been revealed yet,
 *   which would otherwise show as literal `**`. Dropping the dangling one lets
 *   the words keep flowing and the styling snap on when the pair closes;
 * - a heading or list marker at the very end, which carries no text yet.
 *
 * `**` is handled before `*` (and `__` before `_`) so a complete bold run is
 * never mistaken for two unclosed italics.
 */
export function toRenderableMarkdownPrefix(markdown: string): string {
  let text = markdown;

  for (const marker of PAIRED) {
    const isUnclosed = (text.split(marker).length - 1) % 2 === 1;
    if (!isUnclosed) continue;
    const at = text.lastIndexOf(marker);
    text = text.slice(0, at) + text.slice(at + marker.length);
  }

  // A bullet / heading / quote marker that opens the last line and has nothing
  // after it yet. Anchored to the line start so a closing `_` or `*` at the end
  // of a finished emphasis run is never mistaken for one.
  return text.replace(/(?:^|\n)[ \t]*(?:[-*+>]|#{1,6}|\d+\.)[ \t]*$/, "").replace(/\s+$/, "");
}
