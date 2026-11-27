import {
  fileManagementCreateNewFolder,
  fileManagementListFilesAndFolders,
  fileManagementUploadFile,
} from "@/shared/api/generated/file-management/file-management";

const OWNER_TYPE = "claims";
/** Same folder the claim's Files section creates on its first upload. */
const DEFAULT_FOLDER_NAME = "Documents";

export interface ClaimUploadFolder {
  /** One of the claim kind's folders by `name` (handoff 31: `repair_estimates`, `medical_records`…). */
  name: string;
  /** `false`: fail when the claim has no such folder (a medical file never lands in an open one). */
  fallback?: boolean;
}

/**
 * Proof of payment, a signed release, a logged document: the claim endpoints
 * take uuids of files already in the file manager (handoff 07). Upload into
 * `folder` when given and present, else the claim's Other folder (the first
 * open one; "Documents" created when it has none), and return the new files' uuids.
 */
export const uploadClaimFiles = async (
  claimUuid: string,
  files: File[],
  folder?: ClaimUploadFolder,
): Promise<string[]> => {
  if (files.length === 0) return [];
  const listing = await fileManagementListFilesAndFolders({
    owner_type: OWNER_TYPE,
    owner_uuid: claimUuid,
    page: 1,
    limit: 100,
  });
  const named = folder ? listing.folders.find((f) => f.name === folder.name) : undefined;
  if (folder && !named && folder.fallback === false)
    throw new Error(`The claim has no ${folder.name} folder.`);
  // Every claim kind has "Other"; the first folder can be the restricted Medical Records
  // (a driver injury lists it first), which would hide the upload from most viewers.
  let folderUuid = (
    named ??
    listing.folders.find((folder) => folder.name === "other") ??
    listing.folders.find((folder) => !folder.restricted)
  )?.uuid;
  if (!folderUuid) {
    const created = await fileManagementCreateNewFolder({
      name: DEFAULT_FOLDER_NAME,
      owner_type: OWNER_TYPE,
      owner_uuid: claimUuid,
    });
    folderUuid = created.uuid;
  }
  const uploaded = await fileManagementUploadFile({
    owner_type: OWNER_TYPE,
    owner_uuid: claimUuid,
    folder_uuid: folderUuid,
    files,
  });
  return uploaded.files.map((f) => f.uuid);
};
