import { apiClient } from "./client";

/**
 * Resolve a backend-relative path (e.g. a `preview_url` like
 * `/api/v1/voice/voice-previews/x.wav`) against the API host, not the page
 * origin. On split-host deploys (roolerapps-refactor.up.railway.app FE → api.dev.rooler.ai API)
 * pointing an `<audio src>` at the raw path 404s on the FE origin.
 */
export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = apiClient.defaults.baseURL || "";
  // Absolute API base → take its origin; an absolute path replaces the
  // base's own path entirely, which is what these backend URLs expect.
  if (/^https?:\/\//i.test(base)) return new URL(path, base).toString();
  // Relative base = same-origin deploy — the path already works as-is.
  return path;
}
