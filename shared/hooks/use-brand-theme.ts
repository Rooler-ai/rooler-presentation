"use client";

import { useCallback, useSyncExternalStore } from "react";

import {
  applyBrandTheme,
  BRAND_THEME_STORAGE_KEY,
  DEFAULT_BRAND_THEME,
  parseBrandTheme,
  type BrandTheme,
} from "@/shared/lib/brand-theme";

const listeners = new Set<() => void>();

const readStored = (): BrandTheme => {
  try {
    return parseBrandTheme(window.localStorage.getItem(BRAND_THEME_STORAGE_KEY));
  } catch {
    // Storage blocked (private mode): the theme on <html> is the only record.
    return parseBrandTheme(document.documentElement.dataset.brand);
  }
};

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  // Another tab picked a theme: follow it here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== BRAND_THEME_STORAGE_KEY) return;
    applyBrandTheme(parseBrandTheme(event.newValue), document.documentElement);
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
};

/**
 * The brand colour (`shared/lib/brand-theme`) and its setter — saved per browser
 * and applied to `<html data-brand>` at once; the root layout's inline script
 * re-applies it before the first paint of the next load.
 */
export const useBrandTheme = () => {
  const theme = useSyncExternalStore(subscribe, readStored, () => DEFAULT_BRAND_THEME);

  const setTheme = useCallback((next: BrandTheme) => {
    try {
      window.localStorage.setItem(BRAND_THEME_STORAGE_KEY, next);
    } catch {
      // Storage blocked: the theme still applies to this page until it reloads.
    }
    applyBrandTheme(next, document.documentElement);
    listeners.forEach((listener) => listener());
  }, []);

  return { theme, setTheme };
};
