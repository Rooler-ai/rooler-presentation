"use client";

import { useCallback } from "react";

import { useScopedRouter } from "@/shared/ui";

/**
 * Opens an announcement's checked target (`resolveOpenTarget`): an https
 * address leaves in a new tab that cannot reach back, a path opens inside the
 * app in the current organization. Then `onFollow` reports where it led.
 */
export function useOpenAnnouncementTarget(onFollow: (href: string) => void) {
  const router = useScopedRouter();
  return useCallback(
    (href: string, external: boolean) => {
      if (external) window.open(href, "_blank", "noopener,noreferrer");
      else router.push(href);
      onFollow(href);
    },
    [router, onFollow],
  );
}
