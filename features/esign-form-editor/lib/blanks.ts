/** A `[[bracketed]]` part a carrier still has to fill in (the starters' blanks). */
const BLANK_PATTERN = /\[\[[^[\]]*\]\]/g;

/** Offsets of every `[[…]]` in `text`, `to` exclusive. */
export function findBlanks(text: string): { from: number; to: number }[] {
  return Array.from(text.matchAll(BLANK_PATTERN), (match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
}

export const countBlanks = (text: string) => findBlanks(text).length;
