import {
  fileManagementCreateNewFolder,
  fileManagementListFilesAndFolders,
  fileManagementUploadFile,
} from "@/shared/api/generated/file-management/file-management";

/** Where a logged document is filed: a claim of the file, or the file's crash. */
export interface ActivityUploadOwner {
  ownerType: "claims" | "carrier_crashes";
  ownerUuid: string;
}

/** Made when the owner has no open folder, as the claim's Files section does. */
const DEFAULT_FOLDER_NAME = "Documents";

/**
 * "Upload a document" on the file's Activity: the activity takes uuids of files
 * already in the file manager (handoff 44 §2), so upload into the owner's
 * "other" folder (else its first unrestricted one; "Documents" made when it has
 * none) and return the new files' uuids. A restricted folder (a driver injury's
 * Medical Records) is never picked: it would hide the file from most viewers.
 */
export const uploadActivityFiles = async (
  owner: ActivityUploadOwner,
  files: File[],
): Promise<string[]> => {
  if (files.length === 0) return [];
  const { ownerType, ownerUuid } = owner;
  const listing = await fileManagementListFilesAndFolders({
    owner_type: ownerType,
    owner_uuid: ownerUuid,
    page: 1,
    limit: 100,
  });
  const open = listing.folders.filter((folder) => !folder.restricted);
  let folderUuid = (
    open.find((folder) => folder.name === "other") ??
    open.find((folder) => folder.name.endsWith("_other")) ??
    open[0]
  )?.uuid;
  if (!folderUuid) {
    const created = await fileManagementCreateNewFolder({
      name: DEFAULT_FOLDER_NAME,
      owner_type: ownerType,
      owner_uuid: ownerUuid,
    });
    folderUuid = created.uuid;
  }
  const uploaded = await fileManagementUploadFile({
    owner_type: ownerType,
    owner_uuid: ownerUuid,
    folder_uuid: folderUuid,
    files,
  });
  return uploaded.files.map((f) => f.uuid);
};
