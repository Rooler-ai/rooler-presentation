/**
 * Scope of a connection (doc 12 §2.9): shared by the whole ORGANIZATION (the
 * backend's default for a connect), owned by one COMPANY of it (carrier-owned
 * accounts — factoring, a company's own ELD), or private to the caller.
 *
 * Values match the backend contract exactly — `user` (NOT `personal`) is the
 * server-side term. UI copy translates them ("Organization", "Company · <name>",
 * "Personal").
 */
export type OwnerScope = "organization" | "company" | "user";

/** The two scopes the company integrations page connects into (its per-connect toggle). */
export type SharedOwnerScope = Exclude<OwnerScope, "user">;
