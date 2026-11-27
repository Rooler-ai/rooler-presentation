"use client";

import { useEffect, useRef } from "react";

/**
 * Calls `onHidden` each time the page becomes hidden — tab switched, app
 * backgrounded, tab or window closed (`visibilitychange` → `hidden` is the last
 * event a page can count on; `beforeunload` / `unload` do not fire on mobile).
 * The latest `onHidden` is used; the listener is added once.
 */
export function useSaveOnHide(onHidden: () => void) {
  const callback = useRef(onHidden);
  useEffect(() => {
    callback.current = onHidden;
  });

  useEffect(() => {
    const onChange = () => {
      if (document.visibilityState === "hidden") callback.current();
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
}
