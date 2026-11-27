/**
 * Chat attachment bytes.
 *
 * The download is authenticated (same bearer + company headers as any REST
 * call), so a bare `<img src>` cannot fetch it — every attachment is pulled as
 * a blob through the API client and handed to the UI as an object URL.
 *
 * Bytes behind a file uuid never change, so the object URL is cached for the
 * session and reused: a second look at the same photo, or a second click on a
 * 50 MB video, must not re-download it.
 *
 * That same authentication is why the API's `Range` support (BAC-335 B4) is
 * unused here: a `<video>` element fetches its own source and cannot send an
 * `Authorization` header, so a video still plays only once the whole file has
 * arrived. Streaming needs a URL a media element can fetch unaided — a
 * short-lived signed link, or this route accepting a one-time token — which is
 * a backend change, not a client one.
 */
import { customInstance } from "@/shared/api/custom-instance";

import type { FileSummary } from "../model/types";

export type AttachmentKind = "image" | "video" | "file";

export function kindFromMime(contentType: string | null | undefined): AttachmentKind {
  if (contentType?.startsWith("image/")) return "image";
  if (contentType?.startsWith("video/")) return "video";
  return "file";
}

/**
 * `content` is optional on a message that carries a file, so nothing here sends
 * a placeholder character, and the server now strips zero-width characters on
 * the way in (BAC-335 B1). The guard stays for what is already stored: mobile
 * used to send a zero-width space as the caption of a photo, and those rows
 * would otherwise render as an empty text bubble under the image.
 */
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\s]/g;

export function hasVisibleText(content: string | null | undefined): boolean {
  return (content ?? "").replace(INVISIBLE, "").length > 0;
}

/**
 * Upload limits, from §6.3 of the backend's `docs/frontend/chat-contract.md`.
 * Checked before the request so an oversized file fails instantly instead of
 * after a long upload.
 */
export const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024;

/** Why a file cannot be sent, or null when it can. */
export function attachmentRejection(file: File): string | null {
  if (file.size === 0) return `"${file.name}" is empty.`;
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return `"${file.name}" is ${formatFileSize(file.size)} — the limit is ${formatFileSize(
      MAX_ATTACHMENT_BYTES,
    )}.`;
  }
  return null;
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unit]}`;
}

const objectUrlByFileUuid = new Map<string, string>();
const inFlightByFileUuid = new Map<string, Promise<string>>();

/**
 * Object URL for an attachment's bytes, downloaded once per session.
 * Concurrent callers for the same file share one request.
 */
export function attachmentObjectUrl(file: FileSummary): Promise<string> {
  const cached = objectUrlByFileUuid.get(file.uuid);
  if (cached) return Promise.resolve(cached);

  const pending = inFlightByFileUuid.get(file.uuid);
  if (pending) return pending;

  const request = customInstance<Blob>(
    { url: file.download_url, method: "GET" },
    { responseType: "blob" },
  )
    .then((blob) => {
      const objectUrl = URL.createObjectURL(blob);
      objectUrlByFileUuid.set(file.uuid, objectUrl);
      return objectUrl;
    })
    .finally(() => {
      inFlightByFileUuid.delete(file.uuid);
    });

  inFlightByFileUuid.set(file.uuid, request);
  return request;
}

/** Frees every cached blob — call on logout, not on unmount. */
export function revokeAttachmentCache(): void {
  objectUrlByFileUuid.forEach((url) => URL.revokeObjectURL(url));
  objectUrlByFileUuid.clear();
}
