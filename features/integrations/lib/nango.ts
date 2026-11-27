"use client";

import Nango from "@nangohq/frontend";
import type { ConnectUIProps } from "@nangohq/frontend";
import { env } from "@/shared/config/env";

/**
 * Opens the Nango Connect UI iframe with the given session token and resolves
 * once the popup closes. We surface only the `connect` success event; anything
 * else (user cancels, popup closed) resolves as `null` so the caller can decide
 * whether to refetch or show an error.
 */
export type NangoConnectResult = {
  connectionId: string | undefined;
  providerConfigKey: string | undefined;
} | null;

/**
 * Poll the connections list until an unseen uuid appears — Nango fires its
 * `connect` event before its webhook reaches our backend, so a single refetch
 * usually races ahead of the created row. Returns true if the new row showed
 * up within the retry budget, false otherwise.
 */
export const waitForNewConnection = async (
  seenBefore: Set<string>,
  refetch: () => Promise<{ uuid: string }[]>,
  { attempts = 5, delayMs = 1200 }: { attempts?: number; delayMs?: number } = {},
): Promise<boolean> => {
  for (let i = 0; i < attempts; i++) {
    await new Promise((r) => setTimeout(r, delayMs));
    const items = await refetch();
    if (items.some((c) => !seenBefore.has(c.uuid))) return true;
  }
  return false;
};

/**
 * Point the SDK at whichever Nango instance our backend uses to create the
 * session tokens. If backend runs on a self-hosted Nango, the frontend MUST
 * hit the same instance — otherwise the iframe posts back to `api.nango.dev`,
 * where the session state doesn't exist, and the popup dies with
 * "No session found for state".
 */
const NANGO_API_URL = env.nangoApiUrl || undefined;
const NANGO_CONNECT_URL = env.nangoConnectUrl || undefined;

export const openNangoConnect = (
  sessionToken: string,
  options?: Pick<ConnectUIProps, "apiURL" | "baseURL" | "themeOverride" | "lang">,
): Promise<NangoConnectResult> => {
  return new Promise((resolve) => {
    // Nango Connect UI takes the session token exclusively via `openConnectUI`.
    // Passing it also to `new Nango({ connectSessionToken })` seeds a second,
    // parallel session and can cause "No session found for state" on callback.
    const nango = new Nango();
    let settled = false;

    let result: NangoConnectResult = null;

    nango.openConnectUI({
      sessionToken,
      detectClosedAuthWindow: true,
      apiURL: NANGO_API_URL,
      baseURL: NANGO_CONNECT_URL,
      ...options,
      onEvent: (event) => {
        if (event.type === "connect") {
          // Remember the payload, but do NOT close the iframe or resolve yet —
          // Nango still needs to render its own success screen and issue one
          // final internal request. Closing here yields "No session found for
          // state" inside the popup, even though the connection is created.
          const payload = event.payload as {
            connectionId?: string;
            providerConfigKey?: string;
          };
          result = {
            connectionId: payload.connectionId,
            providerConfigKey: payload.providerConfigKey,
          };
          return;
        }
        if (event.type === "close" && !settled) {
          settled = true;
          resolve(result);
        }
      },
    });
  });
};
