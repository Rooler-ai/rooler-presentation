import {
  fileManagementGetFileDownloadUrl,
  fileManagementGetOwnerDownloadUrl,
} from "@/shared/api/generated/file-management/file-management";
import type { FolderDownloadUrlResponse } from "@/shared/api/generated/models";
import { API_CONFIG } from "@/shared/config";

import { breadcrumb, routeTemplate } from "./monitoring";

/**
 * The toast of a download whose link request answered 404. The request
 * carries the page's company selection (`X-Company-IDs`), and a record of a
 * company outside it answers 404 rather than 403 — typically a stale tab after
 * the picker changed. Consumers check `isNotFoundError(error)` and show this;
 * anything else goes through `showApiErrorToast`.
 */
export const DOWNLOAD_NOT_IN_SELECTION_MESSAGE =
  "This file is not available in the selected companies.";

/**
 * Absolute href to navigate to for a link the file-manager handed back.
 *
 * A single file's link is an absolute storage URL and resolves to itself. The
 * zip endpoints (owner, folder, download-all) instead return a path on **our
 * API** — `/api/v1/core/file-manager/…/download?token=…` — which a bare `href`
 * would resolve against the *app* origin, where no such route exists: the user
 * lands on the 404 page instead of getting a file.
 *
 * `apiBaseUrl` is empty when the API is same-origin, and `new URL(path, "")`
 * throws — hence the fallback to the document's own origin, which is what the
 * browser would have used anyway.
 */
export function resolveDownloadHref(url: string, apiBaseUrl: string, appOrigin: string): string {
  return new URL(url, apiBaseUrl || appOrigin).toString();
}

/**
 * Send the browser to a signed link that already carries
 * `Content-Disposition: attachment` — the file-manager's `/download-url`.
 *
 * A click on a detached anchor, not `fetch` + object URL: the signed link points
 * at storage, so fetching it needs that bucket's CORS policy to name this origin
 * (it doesn't, which is why the blob route failed), while a navigation needs
 * nothing. The `download` attribute is ignored cross-origin — the filename rides
 * in the signature instead.
 *
 * The two endpoint families return different shapes of link, and both land here:
 * a single file gives an absolute storage URL, while the zip endpoints (owner,
 * folder, download-all) give a path on **our API** — `/api/v1/core/file-manager/
 * …/download?token=…`. A bare `href` resolves a relative path against the *app*
 * origin, which serves no such route and answers with the 404 page, so it is
 * resolved against the API origin first. An absolute URL ignores the base and
 * passes through untouched.
 */
export function downloadFromSignedUrl(url: string): void {
  const href = resolveDownloadHref(url, API_CONFIG.BASE_URL, window.location.origin);
  // A navigation is invisible to the interceptor and the SDK's xhr crumbs —
  // this is the only trace that a download started. Path only: the query
  // string is the signature (F102).
  breadcrumb("download", "navigating to signed download link", { route: routeTemplate(href) });
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/**
 * Save bytes the app already holds — an object URL from a `blob:` fetch.
 *
 * The counterpart of `downloadFromSignedUrl`, which navigates to a link storage
 * signed. Here the browser is handed local bytes, so the `download` attribute
 * is honoured and the file lands under its real name instead of a uuid.
 */
export function saveObjectUrl(objectUrl: string, filename: string): void {
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/**
 * Resolve a stored file's download link and save it.
 *
 * The sibling `/url` endpoint returns a *view* link: browsers render PDFs and
 * images inline, and saving one by hand writes the storage key — a uuid with no
 * extension. This one downloads under the original filename.
 *
 * Throws whatever the request threw, so callers can report the failure.
 */
export async function downloadStoredFile(fileUuid: string): Promise<void> {
  const { url } = await fileManagementGetFileDownloadUrl(fileUuid);
  downloadFromSignedUrl(url);
}

export type DownloadOwnerDocumentsParams = {
  /** Plural form — `drivers`, `trucks`, `trailers`. The singular is rejected. */
  ownerType: string;
  ownerUuid: string;
  /** Narrow to one category — the download icon on a folder row. */
  folderUuid?: string;
  /**
   * Names the archive. **Always pass it**: without one every driver's download
   * saves as `drivers.zip`, so three of them collide as `drivers(1).zip`,
   * `drivers(2).zip`. No extension — the server appends `.zip`, and the value is
   * signed into the link.
   */
  filename?: string;
};

/**
 * Zip one entity's documents and save them — the Documents tab's `Download (N)`,
 * or one category of it when `folderUuid` is given.
 *
 * Two calls by necessity: the first is authorized by our headers and returns a
 * self-authorizing link, the second is a navigation, which cannot carry
 * `Authorization` / `X-Company-IDs`. Never cache the link — a zip token lives
 * ~120s, so resolve a fresh one on every click.
 *
 * `folderUuid` narrows to *this owner's* files in that category. It is not
 * "download the folder": folders are global category templates, and the
 * folder-wide endpoint would return every driver's CDL in the company.
 *
 * Returns the response so callers can report `file_count` / `total_bytes`, and
 * throws whatever the request threw — including the `413` whose flat body names
 * the limit and the largest subfolders.
 */
export async function downloadOwnerDocuments({
  ownerType,
  ownerUuid,
  folderUuid,
  filename,
}: DownloadOwnerDocumentsParams): Promise<FolderDownloadUrlResponse> {
  const response = await fileManagementGetOwnerDownloadUrl(ownerType, ownerUuid, {
    ...(folderUuid ? { folder_uuid: folderUuid } : {}),
    ...(filename ? { filename } : {}),
  });
  downloadFromSignedUrl(response.url);
  return response;
}
