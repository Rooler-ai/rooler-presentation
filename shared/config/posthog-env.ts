/**
 * PostHog env reads, isolated from `shared/config/env.ts`: the SDK
 * initialises in `instrumentation-client.ts` before the Zod schema parses,
 * and the reads must be literal `process.env.NEXT_PUBLIC_*` so Next inlines
 * them into the client bundle.
 *
 * The project API key is PUBLIC by design (it ships in every client bundle
 * and can only write events), so a checked-in default is safe: deployed
 * builds (`NODE_ENV=production` — dev and prod alike) get the key with zero
 * per-environment ops, while local dev stays silent unless the env var is
 * set. Environments are told apart in PostHog by `$host`.
 */

/** "Rooler Web App" project (org Rooler.ai, us.posthog.com). */
const DEFAULT_PRODUCTION_KEY = "phc_ktjEr3QXVPSvmQNTRPyFJzM2muWi7P3fBuDs3yLVr7Dd";

export const posthogEnv = {
  /** Empty/absent key = SDK stays disabled (local dev default). */
  key:
    process.env.NEXT_PUBLIC_POSTHOG_KEY ||
    (process.env.NODE_ENV === "production" ? DEFAULT_PRODUCTION_KEY : undefined),
  /**
   * Ingestion goes through our own origin (`/ingest` rewrites in
   * next.config.mjs) so ad-blockers can't sever it; this is only the app UI
   * origin for toolbar/deep links.
   */
  uiHost: "https://us.posthog.com",
} as const;
