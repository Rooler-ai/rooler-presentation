import {
  fileManagementCreateNewFolder,
  fileManagementListFilesAndFolders,
  fileManagementUploadFile,
} from "@/shared/api/generated/file-management/file-management";

/** Who keeps an uploaded file: a driver's own files, or a company's. */
export type SopFileOwner =
  { owner_type: "drivers"; owner_uuid: string } | { owner_type: "companies"; owner_uuid: string };

/**
 * Upload into the owner's `folderName` folder (made by the first upload);
 * answers the file's uuid. A signed paper copy's scan and an SOP attachment
 * both go up this way before the SOP call that names them.
 */
export async function uploadSopFile(
  owner: SopFileOwner,
  folderName: string,
  file: File,
): Promise<string> {
  const listing = await fileManagementListFilesAndFolders({ ...owner, page: 1, limit: 200 });
  const folderUuid =
    listing.folders.find((folder) => folder.name === folderName)?.uuid ??
    (await fileManagementCreateNewFolder({ ...owner, name: folderName })).uuid;
  const uploaded = await fileManagementUploadFile({
    ...owner,
    folder_uuid: folderUuid,
    files: [file],
  });
  const fileUuid = uploaded.files[0]?.uuid;
  if (!fileUuid) throw new Error("The upload answered without a file.");
  return fileUuid;
}
