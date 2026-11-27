/**
 * ⌘I on a Mac, Ctrl+I elsewhere — opens and closes Riley (the AI chat) in its
 * current view. "I" as in the inline-AI chord of VS Code, Cursor and GitHub.
 *
 * Both modifiers are accepted on every platform (a Mac user may reach for Ctrl,
 * a Windows keyboard on a Mac sends ⌘ as the Windows key). ⌥ / Shift chords are
 * left alone, and so is a rich-text editor: there ⌘I is italic.
 */
export const RILEY_SHORTCUT_LETTER = "i";

type ShortcutEvent = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey" | "repeat" | "target"
>;

/**
 * The letter the press means: `key` on a Latin layout (Dvorak's I is where it is
 * printed), the physical key otherwise — a Russian layout reports "ш" for the I key.
 */
const pressedLetter = (event: Pick<KeyboardEvent, "key" | "code">): string => {
  if (/^[a-z]$/i.test(event.key)) return event.key.toLowerCase();
  const match = /^Key([A-Z])$/.exec(event.code);
  return match ? match[1]!.toLowerCase() : "";
};

/** A ProseMirror / contenteditable target — ⌘I there is italic, not Riley. */
const isRichTextTarget = (target: EventTarget | null): boolean => {
  const element = target as { closest?: (selector: string) => unknown } | null;
  return Boolean(element?.closest?.('[contenteditable=""], [contenteditable="true"]'));
};

export const isRileyShortcut = (event: ShortcutEvent): boolean =>
  (event.metaKey || event.ctrlKey) &&
  !event.altKey &&
  !event.shiftKey &&
  !event.repeat &&
  pressedLetter(event) === RILEY_SHORTCUT_LETTER &&
  !isRichTextTarget(event.target);

/** macOS / iPadOS — where the chord is ⌘, not Ctrl. */
export const isApplePlatform = (nav: Pick<Navigator, "platform" | "userAgent"> | undefined) => {
  if (!nav) return false;
  const platform =
    (nav as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    nav.platform ??
    "";
  return /mac|iphone|ipad|ipod/i.test(platform) || /Mac OS X/.test(nav.userAgent ?? "");
};

/** How the chord is written for this person: "⌘I" or "Ctrl+I". */
export const rileyShortcutLabel = (apple: boolean) =>
  apple ? `⌘${RILEY_SHORTCUT_LETTER.toUpperCase()}` : `Ctrl+${RILEY_SHORTCUT_LETTER.toUpperCase()}`;
