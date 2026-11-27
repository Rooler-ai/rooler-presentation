"use client";

import * as React from "react";
import { readJsonPreference, writeJsonPreference } from "@/shared/lib/json-preference";

const STORAGE_KEY = "sidebar:active-nav-source";

/** Which copy of a duplicated route — the pinned shortcut or its home in the nav tree. */
export type NavSource = "pinned" | "nav";

const read = (): Record<string, NavSource> => {
  const parsed = readJsonPreference(STORAGE_KEY);
  if (!parsed || typeof parsed !== "object") return {};

  return parsed as Record<string, NavSource>;
};

export type ActiveNavSource = {
  /** The copy that owns the active highlight for `url`; defaults to its nav-tree home. */
  getSource: (url: string) => NavSource;
  /** Record which copy the user just opened so only that one lights up. */
  markNavigated: (url: string, source: NavSource) => void;
};

/**
 * A pinned route is a duplicate of a nav-tree entry, so on that page both copies match the
 * pathname and both would light up — reading as "two open pages". This remembers which copy
 * the user last clicked and hands the highlight to it alone; anything reached another way
 * (fresh load, command palette, deep link) falls back to the canonical nav-tree home.
 */
export const useActiveNavSource = (): ActiveNavSource => {
  const [sourceByUrl, setSourceByUrl] = React.useState<Record<string, NavSource>>({});

  React.useEffect(() => {
    setSourceByUrl(read());
  }, []);

  const markNavigated = React.useCallback((url: string, source: NavSource) => {
    setSourceByUrl((prev) => {
      if (prev[url] === source) return prev;

      const next = { ...prev, [url]: source };
      writeJsonPreference(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const getSource = React.useCallback(
    (url: string): NavSource => sourceByUrl[url] ?? "nav",
    [sourceByUrl],
  );

  return { getSource, markNavigated };
};
