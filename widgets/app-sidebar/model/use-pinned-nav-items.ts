"use client";

import * as React from "react";
import { readJsonPreference, writeJsonPreference } from "@/shared/lib/json-preference";

/**
 * Namespaced per user (uuid suffix), like the menu settings: several
 * dispatchers share one browser at an office workstation. Pins are still
 * routes, not tenant records — one list serves every company the user can
 * switch to.
 */
const storageKey = (userUuid: string) => `sidebar:pinned-nav:${userUuid}`;

/** Pins pre-date the per-user split — the un-suffixed key is the shared list every browser had. */
const LEGACY_PINNED_STORAGE_KEY = "sidebar:pinned-nav";

const readPinnedKeys = (userUuid: string): string[] => {
  // Migration: a user with no list of their own inherits the browser's old
  // shared one (kept in place so the workstation's other users get it too).
  const parsed =
    readJsonPreference(storageKey(userUuid)) ?? readJsonPreference(LEGACY_PINNED_STORAGE_KEY);
  if (!Array.isArray(parsed)) return [];

  return parsed.filter((key): key is string => typeof key === "string");
};

const writePinnedKeys = (userUuid: string, keys: string[]) => {
  writeJsonPreference(storageKey(userUuid), keys);
};

export type PinnedNavItems = {
  pinnedKeys: string[];
  isPinned: (key: string) => boolean;
  togglePin: (key: string) => void;
};

/** `userUuid` null while /auth/me is loading — no pins show and toggles are dropped. */
export const usePinnedNavItems = (userUuid: string | null): PinnedNavItems => {
  const [pinnedKeys, setPinnedKeys] = React.useState<string[]>([]);

  React.useEffect(() => {
    setPinnedKeys(userUuid ? readPinnedKeys(userUuid) : []);
  }, [userUuid]);

  const togglePin = React.useCallback(
    (key: string) => {
      if (!userUuid) return;
      setPinnedKeys((prev) => {
        const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
        writePinnedKeys(userUuid, next);
        return next;
      });
    },
    [userUuid],
  );

  const isPinned = React.useCallback((key: string) => pinnedKeys.includes(key), [pinnedKeys]);

  return { pinnedKeys, isPinned, togglePin };
};
