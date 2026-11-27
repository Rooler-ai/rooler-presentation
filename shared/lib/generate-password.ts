/**
 * Suggest a login password that satisfies `passwordSchema` (10+ chars, at least
 * one digit, one lowercase and one uppercase letter) on the first try.
 *
 * Used by the driver wizard's regenerate button: the operator provisions the
 * account and hands the password over, so it never has to be memorable — only
 * strong and copy-pasteable. Ambiguous glyphs (`O`/`0`, `l`/`1`) are left out
 * because these get read aloud or retyped on a phone.
 *
 * `crypto.getRandomValues` rather than `Math.random`: this string becomes a
 * real credential.
 */
const UPPER = "ABCDEFGHJKMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnpqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%&*?";

const ALPHABET = UPPER + LOWER + DIGITS + SYMBOLS;

const randomInt = (max: number): number => {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] as number) % max;
};

const pick = (chars: string): string => chars[randomInt(chars.length)] as string;

/** `passwordSchema`'s floor — a shorter request would produce a rejected password. */
const MIN_LENGTH = 10;

export function generatePassword(length = 14): string {
  // One of each required class up front, the rest free — then shuffled so the
  // guaranteed characters aren't always in the same positions.
  const required = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SYMBOLS)];
  const rest = Array.from({ length: Math.max(length, MIN_LENGTH) - required.length }, () =>
    pick(ALPHABET),
  );
  const chars = [...required, ...rest];

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j] as string, chars[i] as string];
  }

  return chars.join("");
}
