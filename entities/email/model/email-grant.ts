import type { ConnectionRead } from "@/shared/api/generated/models";

import { emailOAuthProviderOf } from "../lib/email-oauth";

/**
 * A connected mailbox, in the shape every email screen reads. The uuid is the
 * connection uuid — the same value the `/email/*` endpoints take as
 * `grant_uuid`.
 */
export interface EmailGrant {
  uuid: string;
  authenticated_email: string;
  /** `google` | `microsoft` */
  provider: string;
  /** `active | error | revoked | disconnected` — see `isGrantStale`. */
  state: string;
}

const stringOr = (value: unknown, fallback: string): string =>
  typeof value === "string" && value !== "" ? value : fallback;

/**
 * A mailbox row from `GET /integrations/connections?category=email`:
 * `label` is the address and `auth.config` is `{ email, provider }` — the
 * connect half of the row (BAC-433).
 */
export const toEmailGrant = (connection: ConnectionRead): EmailGrant => {
  const config = connection.auth?.config ?? {};
  return {
    uuid: connection.uuid,
    authenticated_email: stringOr(config.email, connection.label ?? ""),
    provider:
      emailOAuthProviderOf(stringOr(config.provider, "")) ??
      emailOAuthProviderOf(connection.provider_key) ??
      stringOr(config.provider, connection.provider_key),
    state: connection.status,
  };
};
