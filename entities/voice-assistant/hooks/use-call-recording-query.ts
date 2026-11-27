"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { apiClient } from "@/shared/api/client";
import { resolveApiUrl } from "@/shared/api/resolve-api-url";
import { voiceAiGetCallRecording } from "@/shared/api/generated/voice-ai/voice-ai";

import { voiceCallsBaseKeys } from "../api/query-keys";

/**
 * Playable pointer for a call's recording — in the entity layer so a call card
 * on any detail page can play it, not just the Logs dialog. Keyed under the
 * shared `voiceCallsBaseKeys.detail` prefix that `features/voice-calls`'
 * `voiceCallsKeys.detail` is spread from.
 * Only fired when the call reports
 * `recording_available` — otherwise the endpoint 404s. Presigned S3 URLs are
 * short-lived (~1h by default), so we mark the result stale a minute before
 * the server's TTL to refetch a fresh URL before it expires.
 */
export function useCallRecordingQuery(uuid: string | null, isAvailable: boolean) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: [...voiceCallsBaseKeys.detail(scopeKey, uuid ?? ""), "recording"] as const,
    queryFn: async () => {
      const rec = await voiceAiGetCallRecording(uuid!);
      // storage="proxy" (Vapi calls since their bucket went private): the url
      // is an auth-required API path an <audio src> can't reach — pull the
      // bytes with the client's headers and hand the tag a blob URL instead.
      // The object URL lives as long as the cache entry; the few KB leaked on
      // a refetch are not worth a revocation dance.
      if (rec.storage === "proxy" && rec.url) {
        const resp = await apiClient.get<Blob>(resolveApiUrl(rec.url), {
          responseType: "blob",
        });
        return { ...rec, url: URL.createObjectURL(resp.data) };
      }
      return rec;
    },
    enabled: Boolean(scopeKey && uuid && isAvailable),
    /**
     * Server default TTL is 3600s; we treat the cached URL as fresh for 40 min
     * to leave headroom. If the URL expires anyway (very old open tab), the
     * <audio> tag will error and the user can reload the modal.
     */
    staleTime: 40 * 60 * 1000,
  });
}
