"use client";

import { useQuery } from "@tanstack/react-query";

import { supportSupportGetConfig } from "@/shared/api/generated/support/support";

import { supportChatKeys } from "../api/query-keys";
import {
  SUPPORT_CONTENT_FALLBACK,
  toSupportContent,
  type SupportContent,
} from "../model/support-config";

/** The backend lets a browser keep the answer for five minutes; so does the cache. */
const CONFIG_STALE_MS = 5 * 60_000;

/**
 * The chat's static content — reply time, hours, help articles — from
 * `GET /support/config`, read when the chat is first opened. Until it answers
 * `isPending` is true; when it cannot be read (404 until staff save it once, a
 * failed request) the chat stands on `SUPPORT_CONTENT_FALLBACK` and says
 * nothing about it — the conversations work without it.
 */
export function useSupportConfig(): { content: SupportContent; isPending: boolean } {
  const { data, isPending } = useQuery({
    queryKey: supportChatKeys.config(),
    queryFn: () => supportSupportGetConfig(),
    select: toSupportContent,
    staleTime: CONFIG_STALE_MS,
  });
  return { content: data ?? SUPPORT_CONTENT_FALLBACK, isPending };
}
