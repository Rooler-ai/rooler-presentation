/**
 * What can be done to a connection. The backend sends no action list — which
 * buttons to show is the client's call, made from three facts on the payload:
 *
 * - `backend === "nango"`: OAuth. No credentials form; re-authorise through
 *   `POST /integrations/connections/{uuid}/reconnect` (a Nango token).
 * - `provider.meta.external_auth === true`: authorised by its own module
 *   (Telegram, mailboxes). No credentials form; re-authorise through the
 *   provider's `auth.connect.path`, never `…/{uuid}/reconnect`. `meta` is a free
 *   dict the spec doesn't pin, so `auth.connect.method === "external_flow"` —
 *   the same fact, on the typed half of the row — counts too.
 * - `auth.credentials_schema` non-empty: credentials that `PATCH
 *   { credentials }` can replace.
 *
 * `backend` alone gets Telegram wrong — it is `in_house` with no credentials
 * form. Rename, settings, test and remove work on every row.
 */
import { resolveIntegrationConfigSchema } from "@/shared/lib/integrations-config-schema";

import type { ConnectionAuth, ConnectionRead, ProviderRead } from "../api/integrations-requests";
import { connectMethodOf, externalFlowOf, type ExternalFlow } from "./connect-method";

/** How a connection re-authorises: a module's own flow, or Nango's token. */
export type ReconnectFlow = ExternalFlow | "nango";

type ProviderFacts = Pick<ProviderRead, "meta" | "auth">;

const isExternalAuth = (provider: ProviderFacts | undefined): boolean =>
  provider !== undefined &&
  (provider.meta?.external_auth === true || connectMethodOf(provider) === "external_flow");

/** Null when the row has no re-authorisation flow (an in-house credentials row). */
export const reconnectFlowOf = (
  connection: Pick<ConnectionRead, "backend">,
  provider: ProviderFacts | undefined,
): ReconnectFlow | null => {
  if (provider && isExternalAuth(provider)) return externalFlowOf(provider);
  return connection.backend === "nango" ? "nango" : null;
};

/** Whether the row has credentials the user can replace. */
export const canUpdateCredentials = (
  connection: Pick<ConnectionRead, "backend"> & {
    auth?: Pick<ConnectionAuth, "credentials_schema" | "config_schema">;
  },
  provider: ProviderFacts | undefined,
): boolean =>
  connection.backend !== "nango" &&
  !isExternalAuth(provider) &&
  resolveIntegrationConfigSchema(connection.auth).credentials.length > 0;
