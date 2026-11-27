import type { AxiosRequestConfig, AxiosResponseHeaders, RawAxiosResponseHeaders } from "axios";

import { readBlobErrorBody, saveObjectUrl } from "@/shared/lib";

/** What a Safety export call sends back beside the bytes. */
export interface SafetyBlobDownloadResult {
  /** The name the file was saved under. */
  filename: string;
  /** `X-Row-Count` (claims CSV); null when the response has none. */
  rowCount: number | null;
  /** `X-Records-Packed` (incident file ZIP); null when the response has none. */
  recordsPacked: number | null;
}

/**
 * A generated call with its `options` forwarded:
 * `(options) => claimsListClaims({ ...params, format: "csv" }, options)`.
 */
export type SafetyBlobRequest = (options: AxiosRequestConfig) => Promise<unknown>;

type ResponseHeaders = RawAxiosResponseHeaders | AxiosResponseHeaders;

/**
 * `Content-Disposition` → filename. Prefers RFC 5987 `filename*=UTF-8''…`,
 * then the quoted / bare `filename=`; null when there is none.
 */
export const parseContentDispositionFilename = (
  header: string | null | undefined,
): string | null => {
  if (!header) return null;
  const extended = /filename\*\s*=\s*(?:[\w-]+)?'[^']*'([^;]+)/i.exec(header);
  if (extended?.[1]) {
    try {
      return decodeURIComponent(extended[1].trim().replace(/^"|"$/g, ""));
    } catch {
      // A malformed escape — fall through to the plain `filename=`.
    }
  }
  const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(header);
  const name = (plain?.[1] ?? plain?.[2])?.trim();
  return name ? name : null;
};

/** Case-insensitive read from an `AxiosHeaders` instance or a plain header object. */
const headerValue = (headers: ResponseHeaders | null, name: string): string | null => {
  if (!headers) return null;
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
  const raw = key === undefined ? undefined : (headers as Record<string, unknown>)[key];
  if (typeof raw === "string") return raw;
  if (typeof raw === "number") return String(raw);
  return null;
};

const headerCount = (headers: ResponseHeaders | null, name: string): number | null => {
  const raw = headerValue(headers, name);
  if (raw === null || raw.trim() === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
};

/** The header-derived part of the result — pure, for tests. */
export const readSafetyBlobHeaders = (
  headers: ResponseHeaders | null,
  fallbackName: string,
): SafetyBlobDownloadResult => ({
  filename:
    parseContentDispositionFilename(headerValue(headers, "content-disposition")) ?? fallbackName,
  rowCount: headerCount(headers, "x-row-count"),
  recordsPacked: headerCount(headers, "x-records-packed"),
});

/**
 * Download a Safety CSV / ZIP / PDF through a generated call and save it.
 *
 * The request layer (`customInstance`) hands back the body only, so the
 * response headers are captured with a pass-through `transformResponse` (the
 * body is a Blob: axios's default JSON transform has nothing to do). Only
 * `X-Row-Count` and `X-Records-Packed` are in the CORS expose list;
 * `Content-Disposition` may be unreadable cross-origin, hence `fallbackName`.
 *
 * On failure the Blob error body is parsed back to JSON (`readBlobErrorBody`)
 * and the error rethrown — call sites toast it with `showApiErrorToast`.
 */
export async function downloadSafetyBlob(
  request: SafetyBlobRequest,
  fallbackName: string,
): Promise<SafetyBlobDownloadResult> {
  let headers: ResponseHeaders | null = null;
  let body: unknown;
  try {
    body = await request({
      responseType: "blob",
      transformResponse: [
        (data: unknown, responseHeaders: AxiosResponseHeaders) => {
          headers = responseHeaders;
          return data;
        },
      ],
    });
  } catch (error) {
    await readBlobErrorBody(error);
    throw error;
  }

  const result = readSafetyBlobHeaders(headers, fallbackName);
  const blob = body instanceof Blob ? body : new Blob([body as BlobPart]);
  const url = URL.createObjectURL(blob);
  try {
    saveObjectUrl(url, result.filename);
  } finally {
    URL.revokeObjectURL(url);
  }
  return result;
}
