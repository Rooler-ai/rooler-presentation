/** What `fetchAuthMeServer` knew when `/auth/me/context` could not be trusted. */
export interface AuthMeUnavailableCause {
  /** HTTP status when the backend answered; `undefined` for network / parse / AuthKit failures. */
  status?: number;
  /** Absolute URL that was called — tells a relative-base-url misconfiguration (F088) from an outage. */
  url?: string;
  /** The underlying error (fetch `TypeError`, `ApiError`, AuthKit cookie failure…). */
  cause?: unknown;
}

/**
 * Thrown by the server guards (`app/page.tsx`, `app/[companyId]/layout.tsx`)
 * when the tenant membership cannot be verified. A dedicated class with a
 * structured `cause` keeps status/url on the event `onRequestError` receives —
 * a generic `Error("Failed to verify…")` produced one digest for 401, 5xx,
 * DNS and JSON failures alike (F005). `status`/`url` deliberately live only in
 * `cause`: a top-level `status` would let the adapter's expected-status rule
 * (401/403 → drop) swallow the one server-side auth failure we must see.
 */
export class AuthMeUnavailableError extends Error {
  override readonly cause: AuthMeUnavailableCause;

  constructor(message: string, options: { cause: AuthMeUnavailableCause }) {
    super(message, options);
    this.name = "AuthMeUnavailableError";
    this.cause = options.cause;
  }
}
