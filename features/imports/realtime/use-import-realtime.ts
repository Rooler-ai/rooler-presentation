"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import { importsKeys } from "../api/query-keys";

export function useImportRealtime(isAuthenticated: boolean) {
  useEffect(() => {
    if (!isAuthenticated) return;

    const unbind = [
      realtimeEventBus.onNotification("import_run_staged", (queryClient, scopeKey, payload) => {
        toast.info(
          payload.message || `${payload.filename} arrived by email and is ready to review.`,
        );
        void queryClient.invalidateQueries({ queryKey: importsKeys.runs(scopeKey) });
        // The staging event means a rule just fired — its match_count /
        // last_matched_at on the Email-rules tab are stale now too.
        void queryClient.invalidateQueries({ queryKey: importsKeys.emailRules(scopeKey) });
      }),
    ];

    return () => unbind.forEach((fn) => fn());
  }, [isAuthenticated]);
}
