// @ts-check
/**
 * The app's Content-Security-Policy, sent as `Content-Security-Policy-Report-Only`
 * (audit 2026-11-23): the browser blocks NOTHING, it only POSTs what the policy
 * would have blocked to `/api/csp-report`. The enforced header stays the one line
 * in next.config.mjs (`frame-ancestors 'self'`).
 *
 * Plain ESM with JSDoc types, because next.config.mjs imports it before any
 * TypeScript is compiled. Pure: the environment comes in as arguments, so the
 * builder is tested as a function (`csp.test.ts`).
 *
 * Every source below was found in the code or in the SDK it loads; the comment
 * names the feature. Three are NOT in the code — the backend hands the address
 * over at runtime — and are marked "assumed": the report-only run is what
 * confirms them.
 *
 * To enforce later: drop 'unsafe-inline' from `script-src` in favour of a
 * per-request nonce (set in proxy.ts — Next's own inline scripts and the theme
 * script in app/layout.tsx need it), then rename the header.
 */

/** Where the browser sends violations; the handler is app/api/csp-report/route.ts. */
export const CSP_REPORT_PATH = "/api/csp-report";

export const CSP_REPORT_ONLY_HEADER = "Content-Security-Policy-Report-Only";

/**
 * @typedef {object} CspEnvironment
 * @property {string} [apiBaseUrl] `NEXT_PUBLIC_BASE_URL` — the backend the browser calls.
 * @property {string} [centrifugoUrl] `NEXT_PUBLIC_CENTRIFUGO_URL` — realtime override.
 * @property {string} [nangoApiUrl] `NEXT_PUBLIC_NANGO_API_URL` — self-hosted Nango API.
 * @property {string} [nangoConnectUrl] `NEXT_PUBLIC_NANGO_CONNECT_URL` — self-hosted Nango Connect UI.
 * @property {boolean} [isDevelopment] `next dev`: React and Turbopack need eval and the HMR socket.
 */

/** @typedef {Record<string, ReadonlyArray<string | null | undefined | false>>} CspDirectives */

/**
 * `https://api.dev.rooler.ai/api/v1` → `https://api.dev.rooler.ai`. A value that
 * is empty or not an absolute http(s)/ws(s) URL gives `null` (a relative API
 * base means same-origin, which `'self'` already covers).
 *
 * @param {string | null | undefined} value
 * @returns {string | null}
 */
export const toCspOrigin = (value) => {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (!["http:", "https:", "ws:", "wss:"].includes(url.protocol)) return null;
    return `${url.protocol}//${url.host}`;
  } catch {
    return null;
  }
};

/**
 * The socket twin of an http origin (`https://x` → `wss://x`) — Nango's SDK
 * opens a websocket on its API host; a ws origin is returned as it is.
 *
 * @param {string | null} origin
 * @returns {string | null}
 */
const toSocketOrigin = (origin) => (origin ? origin.replace(/^http(s?):/, "ws$1:") : null);

/**
 * The directive map. Order is the order in the header.
 *
 * @param {CspEnvironment} [environment]
 * @returns {CspDirectives}
 */
export const cspDirectives = (environment = {}) => {
  const api = toCspOrigin(environment.apiBaseUrl);
  const centrifugo = toCspOrigin(environment.centrifugoUrl);
  // The SDK's defaults when the self-hosted overrides are not set (features/integrations/lib/nango.ts).
  const nangoApi = toCspOrigin(environment.nangoApiUrl) ?? "https://api.nango.dev";
  const nangoConnect = toCspOrigin(environment.nangoConnectUrl) ?? "https://connect.nango.dev";
  const dev = environment.isDevelopment === true;

  return {
    // Anything without its own directive: same origin only. The `/web-static`
    // asset prefix and the `/ingest` PostHog rewrite are paths of this origin.
    "default-src": ["'self'"],

    "script-src": [
      // Next's chunks (`/web-static/_next/…`) and PostHog's lazy bundles
      // (recorder, surveys — fetched from `/ingest/static/…`).
      "'self'",
      // Next's inline bootstrap / RSC payload scripts and the brand-theme
      // script in app/layout.tsx. Goes away with a nonce — see the file note.
      "'unsafe-inline'",
      // WebAssembly only (not JS eval): shiki's regex engine in AI-chat code
      // blocks, pdf.js image decoders in the e-sign editor.
      "'wasm-unsafe-eval'",
      // Google Maps JS API — fuel route map, places autocomplete, the work
      // order location card (`@vis.gl/react-google-maps`).
      "https://maps.googleapis.com",
      "https://*.gstatic.com",
      // Daily's call bundle, loaded by `@vapi-ai/web` for "Test in browser".
      "https://c.daily.co",
      // `next dev` only: React's dev build and Turbopack HMR evaluate strings.
      dev && "'unsafe-eval'",
    ],

    "style-src": [
      "'self'",
      // React `style` attributes, the `<style>` blocks of charts / template
      // previews / email quotes, mapbox-gl, Novu's and Google Maps' injected CSS.
      "'unsafe-inline'",
      // Google Maps loads its fonts' stylesheet.
      "https://fonts.googleapis.com",
    ],

    "img-src": [
      "'self'",
      // Inline icons, mapbox sprites, pasted images in the editors.
      "data:",
      // Previews of files picked or downloaded in the browser, map canvases.
      "blob:",
      // Any https image: an inbound email shows its sender's remote images
      // inline (features/email), the rich-text editor takes an image URL, and
      // files come back as presigned S3 links whose bucket the backend picks.
      // A host list is not possible without proxying email images first.
      "https:",
    ],

    "font-src": [
      // Geist via next/font is self-hosted under `/web-static`.
      "'self'",
      "data:",
      // Google Maps UI font.
      "https://fonts.gstatic.com",
    ],

    "connect-src": [
      // Same-origin API deploys, `/api/*` route handlers, PostHog via `/ingest`.
      "'self'",
      // The backend (axios, SSE streams) when it lives on another host.
      api,
      // Realtime: the Centrifugo URL override when set. Otherwise the address
      // comes from `GET /realtime/connection-token` — assumed to be on our own
      // domain; so are docs/assets hosts.
      centrifugo,
      "https://*.rooler.ai",
      "wss://*.rooler.ai",
      // Mapbox: styles, tiles, directions and geocoding; telemetry.
      "https://api.mapbox.com",
      "https://*.tiles.mapbox.com",
      "https://events.mapbox.com",
      // Google Maps / Places / Directions requests.
      "https://*.googleapis.com",
      "https://*.gstatic.com",
      // Novu notification inbox: REST on `api.`, the socket on `ws.` / `socket.`
      // (`@novu/react` defaults).
      "https://*.novu.co",
      "wss://*.novu.co",
      // Nango (integrations connect flow): API + its websocket.
      nangoApi,
      toSocketOrigin(nangoApi),
      // WorkOS widgets on the profile's security tab.
      "https://api.workos.com",
      // Vapi browser test call: Vapi's API, then Daily's signalling and media.
      "https://api.vapi.ai",
      "https://*.daily.co",
      "wss://*.daily.co",
      // AI-chat voice mode (livekit-client). The server URL comes with the
      // session from the backend — assumed LiveKit Cloud.
      "https://*.livekit.cloud",
      "wss://*.livekit.cloud",
      // Object URLs and data URLs read back with fetch (pdf.js, mapbox-gl, exports).
      "blob:",
      "data:",
      // `next dev` only: the HMR websocket.
      dev && "ws:",
    ],

    "media-src": [
      "'self'",
      "blob:",
      "data:",
      // Call recordings (presigned S3 or provider-hosted), voice previews from
      // the API host, chat video/audio attachments — hosts picked by the backend.
      "https:",
    ],

    "worker-src": [
      // pdf.js worker, emitted under `/web-static/_next/static/media`.
      "'self'",
      // mapbox-gl builds its workers from a blob.
      "blob:",
    ],

    "frame-src": [
      "'self'",
      // PDF previews are object URLs in an <iframe> (PdfViewerSheet, e-sign,
      // chat). The announcement and consent-email frames are `srcdoc`.
      "blob:",
      // Nango Connect UI opens in an iframe.
      nangoConnect,
    ],

    // No plugins anywhere in the app.
    "object-src": ["'none'"],
    // No `<base>` tag: an injected one must not re-root relative URLs.
    "base-uri": ["'self'"],
    // Forms post to the app itself (server actions); sign-in and sign-out leave
    // through a redirect, not a form target.
    "form-action": ["'self'"],
    // `frame-ancestors` is NOT repeated here: it is enforced by the header in
    // next.config.mjs, and the two embeddable public pages are exempt there.

    "report-uri": [CSP_REPORT_PATH],
  };
};

/**
 * `{ "default-src": ["'self'"], … }` → `default-src 'self'; …`. Empty values are
 * skipped, a source repeated inside a directive is written once, and a directive
 * left with no sources is omitted. A source containing `;` or `,` would end the
 * directive (or the header) early, so it throws at build time instead.
 *
 * @param {CspDirectives} directives
 * @returns {string}
 */
export const buildCspHeader = (directives) =>
  Object.entries(directives)
    .map(([name, sources]) => {
      const unique = [
        ...new Set(sources.filter((source) => typeof source === "string" && source.trim() !== "")),
      ].map((source) => String(source).trim());
      for (const source of unique) {
        if (/[;,\s]/.test(source)) {
          throw new Error(`CSP: invalid source ${JSON.stringify(source)} in ${name}`);
        }
      }
      return unique.length > 0 ? `${name} ${unique.join(" ")}` : null;
    })
    .filter((directive) => directive !== null)
    .join("; ");

/**
 * The report-only policy for this build.
 *
 * @param {CspEnvironment} [environment]
 * @returns {string}
 */
export const buildReportOnlyCsp = (environment) => buildCspHeader(cspDirectives(environment));
