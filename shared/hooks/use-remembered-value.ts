"use client";

import { useCallback, useRef } from "react";

/**
 * A small localStorage-backed memory for "what this user last had open" —
 * a filter set, a picker selection. Deliberately NOT a state hook: the value
 * it guards already lives somewhere else (the URL, a store, component state),
 * and this only remembers the last one so the next visit can restore it.
 *
 * The caller passes the FULL key, because the scope that makes a preference
 * correct lives above `shared` — see `usePreferenceScope` (`entities/user`),
 * which namespaces by user (office workstations are shared between shifts)
 * and by company (a remembered filter carries company-scoped uuids).
 *
 * Every access is wrapped: a browser with site data blocked throws on the
 * accessor itself, and a preference is never worth breaking a page over.
 */
export interface RememberedValue {
  /** Last remembered value, or `null` when nothing is stored / storage is unavailable. */
  read: () => string | null;
  /** Stores `value`; an empty value forgets instead, so "clear" really clears. */
  write: (value: string | null) => void;
}

export function useRememberedValue(storageKey: string | null): RememberedValue {
  const keyRef = useRef(storageKey);
  keyRef.current = storageKey;

  const read = useCallback((): string | null => {
    const key = keyRef.current;
    if (!key || typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }, []);

  const write = useCallback((value: string | null): void => {
    const key = keyRef.current;
    if (!key || typeof window === "undefined") return;
    try {
      if (value) window.localStorage.setItem(key, value);
      else window.localStorage.removeItem(key);
    } catch {
      // Storage full or blocked — the preference is lost, nothing else breaks.
    }
  }, []);

  return { read, write };
}
