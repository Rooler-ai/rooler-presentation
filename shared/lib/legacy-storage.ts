/**
 * localStorage left behind by the chat stores that moved into the query cache.
 *
 * Each of those stores used `zustand/persist`, so every browser that ran an
 * older build still holds its last snapshot — chat titles, message text, sender
 * names, connected email addresses — and nothing writes or reads it any more.
 * Removing the store stopped the leak from growing; only this deletes what is
 * already on disk.
 *
 * The last two are the Telegram consent trail: `telegram-auth-storage` held it
 * alongside the session list, and `telegram-terms-accepted` was the flag that
 * briefly replaced it. Consent is a field on the user's settings row now
 * (`features/telegram/model/telegram-terms.ts`), so nothing reads either.
 *
 * Safe to delete a release or two from now, once the blobs are gone from the
 * machines that matter.
 */
const LEGACY_KEYS = [
  "telegram-messages-storage",
  "telegram-dialogs-storage",
  "telegram-attributes-storage",
  "email-nylas-storage",
  "email-attributes-storage",
  "telegram-auth-storage",
  "telegram-terms-accepted",
] as const;

/** Idempotent and cheap — call it once per session, from a client provider. */
export const dropLegacyChatStorage = (): void => {
  if (typeof window === "undefined") return;

  try {
    for (const key of LEGACY_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Private mode / storage disabled: nothing was written there either.
  }
};
