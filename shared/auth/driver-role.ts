/**
 * Organization-wide role slug of a provisioned driver (one role per
 * organization, D9). The backend identifies mobile drivers by their Driver row
 * (doc 12 §2.17, `/mobile/*` only) — this constant only decides the web
 * redirect (`isDriverContext` in `me-context.ts`: the dashboard is office-only,
 * so the server guards send a driver to the download page) and the
 * `staffOnly` directory filter.
 */
export const DRIVER_ROLE = "driver";

/** Public page with the App Store / Google Play links (no auth required). */
export const DRIVER_APP_PATH = "/driver-app";
