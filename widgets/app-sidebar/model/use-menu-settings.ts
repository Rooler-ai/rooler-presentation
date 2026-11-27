"use client";

import * as React from "react";
import { readJsonPreference, writeJsonPreference } from "@/shared/lib/json-preference";

/**
 * User customization of the main nav (Menu settings drawer): section order and
 * per-section / per-item visibility. Stored in localStorage for now — the shape
 * is a plain serializable object so a future server-side preference endpoint
 * can adopt it as-is.
 *
 * Groups are keyed by their (unique) title; items by their app-relative `url`
 * (`/fleet/trucks`) — tenant-independent, so settings survive an organization
 * or company switch.
 */
export type MenuSettings = {
  /** Group titles in display order; groups not listed keep default order at the end. */
  groupOrder: string[];
  /** Hidden group titles. */
  hiddenGroups: string[];
  /** Hidden items' app-relative `url`s. */
  hiddenItems: string[];
};

export const EMPTY_MENU_SETTINGS: MenuSettings = {
  groupOrder: [],
  hiddenGroups: [],
  hiddenItems: [],
};

/**
 * Namespaced per user: several dispatchers/updaters share one browser at an
 * office workstation, so a bare key would leak one person's layout to the
 * next login. (No cross-device sync until the server endpoint exists.)
 */
const storageKey = (userUuid: string) => `sidebar:menu-settings:${userUuid}`;

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === "string");

const readMenuSettings = (userUuid: string): MenuSettings => {
  const parsed = readJsonPreference(storageKey(userUuid));
  if (typeof parsed !== "object" || parsed === null) return EMPTY_MENU_SETTINGS;

  const candidate = parsed as Record<string, unknown>;
  return {
    groupOrder: isStringArray(candidate.groupOrder) ? candidate.groupOrder : [],
    hiddenGroups: isStringArray(candidate.hiddenGroups) ? candidate.hiddenGroups : [],
    hiddenItems: isStringArray(candidate.hiddenItems) ? candidate.hiddenItems : [],
  };
};

const writeMenuSettings = (userUuid: string, settings: MenuSettings) => {
  writeJsonPreference(storageKey(userUuid), settings);
};

export type MenuSettingsState = {
  settings: MenuSettings;
  save: (next: MenuSettings) => void;
};

/** `userUuid` null while /auth/me is loading — defaults apply and saves are dropped. */
export const useMenuSettings = (userUuid: string | null): MenuSettingsState => {
  const [settings, setSettings] = React.useState<MenuSettings>(EMPTY_MENU_SETTINGS);

  React.useEffect(() => {
    setSettings(userUuid ? readMenuSettings(userUuid) : EMPTY_MENU_SETTINGS);
  }, [userUuid]);

  const save = React.useCallback(
    (next: MenuSettings) => {
      if (!userUuid) return;
      setSettings(next);
      writeMenuSettings(userUuid, next);
    },
    [userUuid],
  );

  return { settings, save };
};
