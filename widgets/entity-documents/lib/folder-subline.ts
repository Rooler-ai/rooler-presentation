import type { FolderRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

const fileCount = (n: number) => `${n} file${n === 1 ? "" : "s"}`;

/**
 * "3 files · Uploaded Oct 03, 2026" (the newest), or "No files yet"; a
 * restricted folder (a claim's Medical Records) starts with "Restricted · ".
 */
export const folderSubline = (folder: Pick<FolderRead, "files" | "restricted">): string => {
  const files = folder.files ?? [];
  const prefix = folder.restricted ? "Restricted · " : "";
  if (files.length === 0) return `${prefix}No files yet`;
  const newest = files.reduce((a, b) => (a.created_at > b.created_at ? a : b));
  return `${prefix}${fileCount(files.length)} · Uploaded ${formatDate(newest.created_at)}`;
};

/**
 * What an empty restricted folder says: for a viewer without access the
 * backend lists it with no files (a claim's Medical Records).
 */
export const RESTRICTED_FOLDER_EMPTY_TEXT =
  "Only the claim owner and people with medical access see these files.";
