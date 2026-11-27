/**
 * Axios adapter that answers from recorded API responses.
 *
 * Fixtures live in `public/mock/` (written by `scripts/mask-fixtures.mjs` from
 * recordings of the dev app, names and contacts masked):
 *   index.json            { "<METHOD> <path>": "<file>.json" }
 *   <file>.json           [{ search, status, body }]   one entry per recorded query
 *   /mock-files/<path>.pdf  a binary answer (`responseType: "blob"`), e.g. a bill's PDF,
 *                         saved from the dev app and masked like the JSON (outside
 *                         public/mock, which mask-fixtures.mjs rewrites)
 *
 * Slides can also register their own answers (`registerMock`) — for a scene the
 * recording does not contain, or to change a row on a beat.
 */
import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";

type Variant = { search: string; status: number; body: unknown };
type Override = (req: { method: string; path: string; params: URLSearchParams; body: unknown }) => unknown;

const BASE = "/mock";
let indexPromise: Promise<Record<string, string>> | null = null;
const fileCache = new Map<string, Promise<Variant[]>>();
const overrides = new Map<string, Override>();

const loadIndex = () =>
  (indexPromise ??= fetch(`${BASE}/index.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));

const loadFile = (file: string) => {
  let p = fileCache.get(file);
  if (!p) {
    p = fetch(`${BASE}/${file}`).then((r) => r.json());
    fileCache.set(file, p);
  }
  return p;
};

/** `registerMock("GET", "/api/v1/loads", () => ({ items: [] }))` — exact path, overrides fixtures. */
export const registerMock = (method: string, path: string, fn: Override) => {
  overrides.set(`${method.toUpperCase()} ${path}`, fn);
  return () => overrides.delete(`${method.toUpperCase()} ${path}`);
};

const toParams = (config: InternalAxiosRequestConfig, url: URL): URLSearchParams => {
  const params = new URLSearchParams(url.search);
  const extra = config.params as Record<string, unknown> | undefined;
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v === undefined || v === null) continue;
      if (Array.isArray(v)) v.forEach((item) => params.append(k, String(item)));
      else params.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    }
  }
  return params;
};

/** The recorded entry whose query shares the most params with the request. */
const pickVariant = (variants: Variant[], params: URLSearchParams): Variant | undefined => {
  if (variants.length <= 1) return variants[0];
  const wanted = new Set([...params.entries()].map(([k, v]) => `${k}=${v}`));
  let best: Variant | undefined;
  let bestScore = -1;
  for (const variant of variants) {
    const theirs = [...new URLSearchParams(variant.search).entries()].map(([k, v]) => `${k}=${v}`);
    const score = theirs.filter((p) => wanted.has(p)).length * 2 - Math.abs(theirs.length - wanted.size) * 0.1;
    if (score > bestScore) {
      best = variant;
      bestScore = score;
    }
  }
  return best;
};

const respond = (config: InternalAxiosRequestConfig, status: number, data: unknown): AxiosResponse => ({
  data,
  status,
  statusText: String(status),
  headers: new AxiosHeaders({ "content-type": "application/json" }),
  config,
  request: {},
});

export const mockAdapter: AxiosAdapter = async (config) => {
  const method = (config.method ?? "get").toUpperCase();
  const url = new URL(config.url ?? "/", "http://mock.local");
  const path = url.pathname.startsWith("/api/v1") ? url.pathname : `/api/v1${url.pathname}`;
  const params = toParams(config, url);
  const key = `${method} ${path.replace(/\/$/, "") || "/"}`;
  let body: unknown = config.data;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { /* keep string */ }
  }

  const override = overrides.get(key) ?? overrides.get(`${method} ${path}`);
  if (override) return respond(config, 200, await override({ method, path, params, body }));

  if (config.responseType === "blob" && method === "GET") {
    const res = await fetch(`/mock-files/${path.replace(/^\/api\/v1\//, "")}.pdf`).catch(() => null);
    if (res?.ok) return { ...respond(config, 200, await res.blob()), headers: new AxiosHeaders({ "content-type": "application/pdf" }) };
  }

  const index = await loadIndex();
  const file = index[key] ?? index[`${method} ${path}`];
  if (file) {
    const variant = pickVariant(await loadFile(file), params);
    if (variant) {
      if (variant.status >= 400) {
        throw new AxiosError(`Mock ${variant.status}`, String(variant.status), config, {}, respond(config, variant.status, variant.body));
      }
      return respond(config, variant.status, variant.body);
    }
  }

  // Writes succeed (the slide decides what changes on screen); unknown reads 404.
  if (method !== "GET") return respond(config, 200, body ?? {});
  if (process.env.NODE_ENV === "development") console.debug("[mock] no fixture for", key, params.toString());
  throw new AxiosError("Mock 404", "404", config, {}, respond(config, 404, { detail: "Not recorded" }));
};
