"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { invalidateArBatchPostingQueries } from "./patch-ar-batch-posting-cache";

/**
 * Cross-window sync for AR batches. The batch loads popup lives in a separate
 * browser window with its own React Query cache, so mutations there don't
 * reach the main batches list (and vice versa). Each mutation broadcasts the
 * affected `batchUuid` here; subscribers in other windows invalidate their
 * local caches in response.
 */

const CHANNEL_NAME = "ar-batch-sync";

type ArBatchSyncMessage = {
  type: "batch-changed";
  batchUuid: string;
};

const isSupported = (): boolean =>
  typeof window !== "undefined" && typeof BroadcastChannel !== "undefined";

let senderChannel: BroadcastChannel | null = null;

function getSenderChannel(): BroadcastChannel | null {
  if (!isSupported()) return null;
  if (!senderChannel) senderChannel = new BroadcastChannel(CHANNEL_NAME);
  return senderChannel;
}

export function broadcastArBatchChange(batchUuid: string): void {
  const channel = getSenderChannel();
  if (!channel) return;
  const message: ArBatchSyncMessage = { type: "batch-changed", batchUuid };
  try {
    channel.postMessage(message);
  } catch {
    // BroadcastChannel can throw if the channel is closed mid-call; ignore.
  }
}

function isArBatchSyncMessage(data: unknown): data is ArBatchSyncMessage {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as { type?: unknown }).type === "batch-changed" &&
    typeof (data as { batchUuid?: unknown }).batchUuid === "string"
  );
}

export function useArBatchSyncSubscriber(): void {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  useEffect(() => {
    if (!isSupported()) return;
    const channel = new BroadcastChannel(CHANNEL_NAME);
    const handler = (event: MessageEvent) => {
      if (!isArBatchSyncMessage(event.data)) return;
      void invalidateArBatchPostingQueries(queryClient, scopeKey, event.data.batchUuid);
    };
    channel.addEventListener("message", handler);
    return () => {
      channel.removeEventListener("message", handler);
      channel.close();
    };
  }, [queryClient, scopeKey]);
}
