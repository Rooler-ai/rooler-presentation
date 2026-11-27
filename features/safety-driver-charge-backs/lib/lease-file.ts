import type { DocumentSlotsRead } from "@/shared/api/generated/models";

/** The backend caps every uploaded file at 50 MB (the shared `FileUploadDialog`'s default too). */
export const LEASE_FILE_MAX_BYTES = 50 * 1024 * 1024;

/**
 * The file a lease-file upload just created, from the Documents tab the upload
 * answers with (`POST /drivers/{uuid}/document-slots` returns the whole tab,
 * not the new file). `other_files` is newest first; the pick is, in order:
 * the first file not in `previousUuids` (the tab as cached before the upload)
 * whose name matches, any file not in `previousUuids`, the newest file of that
 * name, and only then the newest file. `null` when the tab lists none.
 */
export const pickUploadedLeaseFile = (
  tab: Pick<DocumentSlotsRead, "other_files">,
  fileName: string,
  previousUuids?: ReadonlySet<string>,
): string | null => {
  const files = tab.other_files ?? [];
  const fresh = previousUuids ? files.filter((file) => !previousUuids.has(file.uuid)) : [];
  const pick =
    fresh.find((file) => file.name === fileName) ??
    fresh[0] ??
    files.find((file) => file.name === fileName) ??
    files[0];
  return pick?.uuid ?? null;
};
