"use client";

import { useSyncExternalStore } from "react";
import { realtimeClient, type RealtimeStatus } from "./client";

/** Live connection status of the realtime client (SSR-safe: `idle` on server). */
export function useRealtimeStatus(): RealtimeStatus {
  return useSyncExternalStore(
    realtimeClient.subscribeStatus,
    realtimeClient.getStatus,
    () => "idle" as const,
  );
}
