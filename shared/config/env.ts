/**
 * Centralized access to the `NEXT_PUBLIC_*` env vars, validated with Zod at
 * module load (fail-fast: a schema violation throws at boot, not at first use).
 *
 * Next.js inlines `NEXT_PUBLIC_*` vars **statically** at build time, so every
 * var MUST be referenced literally as `process.env.NEXT_PUBLIC_X` below — no
 * dynamic lookup, destructuring, or loops, or the value never reaches the
 * client bundle.
 *
 * Every var here is optional: each read site feature-gates on absence (maps
 * hidden without a key, store badges hidden without URLs, etc.), so an
 * environment may legitimately omit any of them. Mark a var required
 * (`z.string()`) only when EVERY environment must define it.
 */
import { z } from "zod";

const envSchema = z.object({
  /** API origin; empty/absent = same-origin (see `API_CONFIG.BASE_URL`). */
  baseUrl: z.string().optional(),
  /** WorkOS AuthKit redirect URI; also anchors post-login/logout origins. */
  workosRedirectUri: z.string().optional(),
  /** Google Maps JS API key; map UIs render nothing / a stub without it. */
  googleMapsApiKey: z.string().optional(),
  /** Mapbox token for load/trip route maps. */
  mapboxToken: z.string().optional(),
  /** Override for the Centrifugo URL returned by `/realtime/connection-token`. */
  centrifugoUrl: z.string().optional(),
  /** Novu Inbox application identifier. */
  novuApplicationIdentifier: z.string().optional(),
  /** Self-hosted Nango API origin (must match the backend's instance). */
  nangoApiUrl: z.string().optional(),
  /** Self-hosted Nango Connect UI origin. */
  nangoConnectUrl: z.string().optional(),
  /** Vapi PUBLIC key — enables "Test in browser" web calls on Vapi assistants. */
  vapiPublicKey: z.string().optional(),
  /** App Store listing shown on the public /driver-app page. */
  driverAppAppStoreUrl: z.string().optional(),
  /** Google Play listing shown on the public /driver-app page. */
  driverAppGooglePlayUrl: z.string().optional(),
  /**
   * PostHog — catalogued here for discovery only. The SDK reads through
   * `shared/config/posthog-env.ts` (init runs in instrumentation-client
   * before this schema parses). Unset = checked-in project key on
   * production builds, disabled in local dev.
   */
  posthogKey: z.string().optional(),
});

export const env = envSchema.parse({
  baseUrl: process.env.NEXT_PUBLIC_BASE_URL,
  workosRedirectUri: process.env.NEXT_PUBLIC_WORKOS_REDIRECT_URI,
  googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
  mapboxToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN,
  centrifugoUrl: process.env.NEXT_PUBLIC_CENTRIFUGO_URL,
  novuApplicationIdentifier: process.env.NEXT_PUBLIC_NOVU_APPLICATION_IDENTIFIER,
  nangoApiUrl: process.env.NEXT_PUBLIC_NANGO_API_URL,
  nangoConnectUrl: process.env.NEXT_PUBLIC_NANGO_CONNECT_URL,
  vapiPublicKey: process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY,
  driverAppAppStoreUrl: process.env.NEXT_PUBLIC_DRIVER_APP_APPSTORE_URL,
  driverAppGooglePlayUrl: process.env.NEXT_PUBLIC_DRIVER_APP_GOOGLE_PLAY_URL,
  posthogKey: process.env.NEXT_PUBLIC_POSTHOG_KEY,
});
