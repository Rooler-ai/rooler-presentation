"use client";

/**
 * Telegram terms consent — the ONE place that knows where consent lives.
 *
 * It lives on the user's settings row now: `telegram_terms_accepted` in
 * `/core/user-settings`, read and written through `entities/user`. That closes
 * what the browser flag could not — consent is bound to a person rather than a
 * browser profile, so another machine does not re-ask, and a second person
 * signing in on this one is asked in their own name instead of inheriting an
 * agreement they never saw.
 *
 * The shape here has not changed with the endpoint: an async read that can be
 * pending and an async accept that can fail is what the feature already talked
 * to, which is why the swap is confined to this file. What did change is that
 * both can now fail for real, so `fetchTelegramTermsAccepted` answers `null`
 * for "could not tell" — a failed read must not push a connected user into the
 * terms screen.
 *
 * Nobody carries the old localStorage flag over: an accepted user who has no
 * server record is asked once more, and that is what puts the record there.
 * The blobs themselves are deleted by `dropLegacyChatStorage`.
 */

import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  readUserSettings,
  fetchUserSettings,
  useUpdateUserSettings,
  userSettingsQueryOptions,
} from "@/entities/user";

/** Has this user accepted the Telegram terms? `false` until the row is loaded. */
export function useTelegramTermsAccepted(): boolean {
  const { data } = useQuery({
    ...userSettingsQueryOptions(),
    select: (settings) => settings.telegram_terms_accepted,
  });
  return data ?? false;
}

/**
 * Records the acceptance; resolves once the settings row comes back updated.
 * Zero-argument on purpose — which field carries consent is this file's
 * business, not the connect flow's.
 */
export function useAcceptTelegramTerms(): () => Promise<void> {
  const { mutateAsync } = useUpdateUserSettings();

  return useCallback(async () => {
    await mutateAsync({ telegram_terms_accepted: true });
  }, [mutateAsync]);
}

/**
 * Consent for code outside React: `true`, `false`, or `null` when the settings
 * row could not be read — which is not a refusal, and callers must not treat it
 * as one. The tri-state is owned here rather than left to each caller's catch.
 */
export const fetchTelegramTermsAccepted = async (): Promise<boolean | null> => {
  try {
    const settings = await fetchUserSettings();
    return settings.telegram_terms_accepted;
  } catch {
    // The QueryCache reported the failure already (F006); all this decides is
    // what the connect flow does without an answer — fall back to a row read
    // earlier in the session, and to "cannot tell" if there is none.
    return readTelegramTermsAccepted();
  }
};

/** Whatever the cache already holds; `null` when the row is not loaded. */
export const readTelegramTermsAccepted = (): boolean | null =>
  readUserSettings()?.telegram_terms_accepted ?? null;
