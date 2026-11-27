"use client";

/**
 * Developer view of the AI chat: the model's reasoning text while a reply
 * streams. Tool calls are cards everyone sees (Figma 4769:96468).
 *
 * Turned on with `?debug=true` on any page and remembered for the tab
 * (sessionStorage), so it survives navigation and the panel/page switch;
 * `?debug=false` turns it off. Read after mount, so server and first client
 * render agree (off).
 */
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

const STORAGE_KEY = "ai-chat:debug";
export const AGENT_DEBUG_PARAM = "debug";

export function useAgentDebug(): boolean {
  const param = useSearchParams()?.get(AGENT_DEBUG_PARAM) ?? null;
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    try {
      if (param === "true") sessionStorage.setItem(STORAGE_KEY, "1");
      else if (param === "false") sessionStorage.removeItem(STORAGE_KEY);
      setEnabled(sessionStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      // Storage blocked (private mode, sandbox): the URL alone decides.
      setEnabled(param === "true");
    }
  }, [param]);

  return enabled;
}
