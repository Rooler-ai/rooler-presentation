/**
 * The Nylas OAuth flow for mailboxes (Gmail / Outlook), connect and
 * re-authorise alike.
 *
 * Connecting is a full-page redirect, not a credentials form: `GET
 * /integrations/connections/email/auth-url` hands back the provider's consent
 * URL, the user authorises there, and the backend's callback sends the browser
 * to `redirect_url` with `success`/`email`/`provider`/`grant_uuid` (or `error`)
 * query params. No row exists until that callback succeeds, so an abandoned
 * consent screen leaves nothing behind.
 *
 * Lives in the entity because both `features/email` (the expired-mailbox
 * screens) and `features/integrations` (the connection card) start it.
 */
import { integrationsEmailAuthUrl } from "@/shared/api/generated/integrations/integrations";

export type EmailOAuthProvider = "google" | "microsoft";

/** Catalog `provider_key` → the auth-url `provider` param. */
export const EMAIL_OAUTH_PROVIDER_KEYS: Record<string, EmailOAuthProvider> = {
  "nylas-google": "google",
  "nylas-microsoft": "microsoft",
};

/**
 * The OAuth provider behind a mailbox, from either its `provider` field
 * (`google`) or its catalog key (`nylas-google`); null for anything else.
 */
export const emailOAuthProviderOf = (
  value: string | null | undefined,
): EmailOAuthProvider | null => {
  if (value === "google" || value === "microsoft") return value;
  return (value && EMAIL_OAUTH_PROVIDER_KEYS[value]) || null;
};

export interface StartEmailOAuthOptions {
  provider: EmailOAuthProvider;
  /** The mailbox address; pre-fills the consent screen. */
  loginHint?: string;
  /**
   * Re-authorise this mailbox instead of adding one. The grant is refreshed on
   * the same row, so its uuid — and every thread keyed on it — survives.
   */
  connectionUuid?: string;
  /** Where the browser lands afterwards. Defaults to the current page. */
  redirectUrl?: string;
}

/**
 * Fetch the consent URL and leave the app for it. Resolves only on failure —
 * on success the browser navigates away. The endpoint is typed `unknown`, so
 * the shape is guarded at runtime (string-typed API data has arrived as
 * objects before — QF-12).
 */
export const startEmailOAuth = async ({
  provider,
  loginHint,
  connectionUuid,
  redirectUrl,
}: StartEmailOAuthOptions): Promise<void> => {
  const response = (await integrationsEmailAuthUrl({
    provider,
    login_hint: loginHint,
    connection_uuid: connectionUuid,
    redirect_url: redirectUrl ?? window.location.href,
  })) as { auth_url?: unknown };
  const authUrl = response?.auth_url;
  if (typeof authUrl !== "string" || authUrl === "") {
    throw new Error("The email auth-url endpoint returned no URL");
  }
  window.location.assign(authUrl);
};

export type EmailOAuthReturn =
  { success: true; email: string | null } | { success: false; error: string };

/**
 * Parse the query params the OAuth callback lands with; `null` when the
 * current URL is not an OAuth return at all. The callback MERGES its params
 * into `redirect_url`'s own query (backend 34d46696), so the page's
 * `?company=` and the like sit beside them and are left alone here.
 */
export const readEmailOAuthReturn = (params: URLSearchParams): EmailOAuthReturn | null => {
  const success = params.get("success");
  if (success === null) return null;
  if (success.toLowerCase() === "true") {
    return { success: true, email: params.get("email") };
  }
  return {
    success: false,
    error: params.get("error") || params.get("message") || "Email authentication failed",
  };
};

/** The params the callback appends — and nothing else the URL carries. */
const EMAIL_OAUTH_RETURN_PARAMS = [
  "success",
  "email",
  "provider",
  "grant_uuid",
  "error",
  "message",
];

/**
 * The page's search string without the OAuth result params — what the URL is
 * reset to once the result was toasted, so a reload does not replay it while
 * the company selection (`?company=`) the user left from survives. Empty
 * string when nothing else was there.
 */
export const withoutEmailOAuthReturn = (search: string): string => {
  const params = new URLSearchParams(search);
  for (const name of EMAIL_OAUTH_RETURN_PARAMS) params.delete(name);
  const rest = params.toString();
  return rest ? `?${rest}` : "";
};
