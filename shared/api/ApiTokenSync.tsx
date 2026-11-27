"use client";

import { useAccessToken } from "@workos-inc/authkit-nextjs/components";
import { useEffect, useRef } from "react";
import { setAccessToken, setOnRefreshListener } from "@/shared/api/client";
import { logger } from "@/shared/lib/logger";
import { reportError } from "@/shared/lib/monitoring";

/**
 * Global Token Sync Component.
 * Bridges React Context (AuthKit) to Global singletons (Axios).
 */
export function ApiTokenSync() {
  const { accessToken, refresh } = useAccessToken();

  // AuthKit hands out a new `refresh` identity across renders; re-registering
  // the listener on each change opened a cleanup → null → re-set window where
  // a 401 found no listener and stalled for the full wait (F012). The ref keeps
  // one listener alive for the component's lifetime and always calls the latest.
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    setOnRefreshListener(() => {
      refreshRef.current().catch((err: unknown) => {
        // Release every waiter now: a dead session must not sit out the 10 s race (F012).
        setAccessToken(null);
        logger.error("[ApiTokenSync] Refresh failed", err);
        reportError(err, { tags: { auth: "refresh_failed" } });
      });
    });

    return () => setOnRefreshListener(null);
  }, []);

  useEffect(() => {
    // Only sync when we have a definitive state (string or null).
    // WorkOS SDK might return undefined briefly during initialization even if loading is false.
    if (accessToken !== undefined) {
      setAccessToken(accessToken);
    }
  }, [accessToken]);

  return null;
}
