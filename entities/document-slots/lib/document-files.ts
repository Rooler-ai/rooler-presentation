import type { LinkedFileRead, SlotFileRead } from "@/shared/api/generated/models";
import { documentSlotsDriverDocumentUrl } from "@/shared/api/generated/document-slots/document-slots";
import { fileManagementGetFileUrl } from "@/shared/api/generated/file-management/file-management";
import { downloadFromSignedUrl, downloadStoredFile } from "@/shared/lib";

import type { DocumentSlotsOwner } from "../model/owner";
import { formatBytes } from "@/shared/hooks/use-file-upload";
import { formatDate, capitalize } from "@/shared/lib/format";

/** A File Manager folder name for people: "truck_other" → "Truck other"; none → null. */
export const fileFolderLabel = (folder: string | null | undefined): string | null => {
  const value = folder?.trim();
  if (!value) return null;
  const words = value.replace(/[_-]+/g, " ").trim();
  return capitalize(words);
};

/** A file's folder as people read it: the server's `folder_name`, else the code made readable. */
export const fileFolderName = (file: Pick<SlotFileRead, "folder" | "folder_name">): string =>
  file.folder_name?.trim() || fileFolderLabel(file.folder) || "No folder";

export interface OtherFilesGroup {
  name: string;
  files: SlotFileRead[];
}

/**
 * Other files by folder ("Other files", "Insurance", a company folder), in the
 * order the server lists them (newest upload first), so the newest file's
 * folder comes first.
 */
export const otherFilesByFolder = (files: readonly SlotFileRead[]): OtherFilesGroup[] => {
  const groups = new Map<string, SlotFileRead[]>();
  for (const file of files) {
    const name = fileFolderName(file);
    const list = groups.get(name);
    if (list) list.push(file);
    else groups.set(name, [file]);
  }
  return [...groups].map(([name, list]) => ({ name, files: list }));
};

/** An Other files row's second line (the folder is the group heading): "1.2 MB · Oct 20, 2026 · Dana Ruiz". */
export const otherFileLine = (file: SlotFileRead): string =>
  [
    file.size ? formatBytes(file.size, 1) : null,
    formatDate(file.uploaded_at),
    file.uploaded_by?.name ?? null,
  ]
    .filter(Boolean)
    .join(" · ");

/** The kind of a linked file, as the row's label says it. */
export const LINKED_FILE_KIND_LABEL: Record<LinkedFileRead["kind"], string> = {
  inspection_report: "Inspection report",
  insurance_schedule: "Insurance schedule",
};

/**
 * Where a linked file's record lives (company-less path; prefix with the
 * company): an inspection → its page, an insurance document → the fleet
 * insurance document page.
 */
export const linkedRecordPath = (record: LinkedFileRead["record"]): string =>
  record.type === "inspection"
    ? `/safety/inspection/${record.uuid}`
    : `/fleet/insurance/documents/${record.uuid}`;

/**
 * Open a stored file in a new tab (`GET /core/file-manager/files/{uuid}/url`,
 * `file:read`). The tab is opened inside the click, so the browser doesn't
 * block it, then pointed at the signed link.
 */
export async function viewStoredFile(fileUuid: string): Promise<void> {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  try {
    const { url } = await fileManagementGetFileUrl(fileUuid);
    if (tab) tab.location.href = url;
    else window.open(url, "_blank", "noopener,noreferrer");
  } catch (error) {
    tab?.close();
    throw error;
  }
}

/**
 * Open one of the tab's files for its owner. A driver's files go through
 * `GET /drivers/{uuid}/document-slots/files/{file_uuid}/url` (it checks the
 * slot's permission and records views of restricted files); a truck's or
 * trailer's through the File Manager (`file:read`). View opens a new tab inside
 * the click, so the browser doesn't block it; download saves the file.
 */
export async function openDocumentFile(
  owner: DocumentSlotsOwner,
  fileUuid: string,
  mode: "view" | "download",
): Promise<void> {
  if (owner.type !== "driver") {
    return mode === "download" ? downloadStoredFile(fileUuid) : viewStoredFile(fileUuid);
  }
  if (mode === "download") {
    const { url } = await documentSlotsDriverDocumentUrl(owner.uuid, fileUuid, { download: true });
    downloadFromSignedUrl(url);
    return;
  }
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  try {
    const { url } = await documentSlotsDriverDocumentUrl(owner.uuid, fileUuid);
    if (tab) tab.location.href = url;
    else window.open(url, "_blank", "noopener,noreferrer");
  } catch (error) {
    tab?.close();
    throw error;
  }
}
