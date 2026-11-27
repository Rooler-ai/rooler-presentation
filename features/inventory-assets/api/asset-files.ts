import {
  fileManagementGetFileUrl,
  fileManagementListFilesAndFolders,
  fileManagementUploadFile,
} from "@/shared/api/generated/file-management/file-management";
import type { FolderRead } from "@/shared/api/generated/models";

import {
  ASSET_FILES_OWNER_TYPE,
  ASSET_FOLDER,
  findAssetFolder,
  firstAssetPhoto,
  groupAssetUploads,
} from "../model/asset-files";

/*
 * The asset's own reads and writes of the file manager (the generated client,
 * as the claim's uploads do — a feature may not import the files feature).
 * The Documents tab's tiles are the shared widget, injected by the route.
 */

/** The asset's folders with their files (the system folders exist from the first read). */
export const listAssetFolders = async (assetUuid: string): Promise<FolderRead[]> => {
  const listing = await fileManagementListFilesAndFolders({
    owner_type: ASSET_FILES_OWNER_TYPE,
    owner_uuid: assetUuid,
    page: 1,
    limit: 100,
  });
  return listing.folders;
};

/**
 * Put the picked files on the asset: pictures into Photos, the rest into
 * Receipts (Other, or the first folder, when one is missing).
 */
export const uploadAssetFiles = async (assetUuid: string, files: File[]): Promise<void> => {
  if (files.length === 0) return;
  const folders = await listAssetFolders(assetUuid);
  for (const [key, group] of groupAssetUploads(files)) {
    const folder =
      findAssetFolder(folders, key) ?? findAssetFolder(folders, ASSET_FOLDER.other) ?? folders[0];
    if (!folder) throw new Error("The asset has no document folders yet.");
    await fileManagementUploadFile({
      owner_type: ASSET_FILES_OWNER_TYPE,
      owner_uuid: assetUuid,
      folder_uuid: folder.uuid,
      files: group,
    });
  }
};

export interface AssetPhoto {
  fileUuid: string;
  name: string;
  /** A signed link that renders the image; short-lived. */
  url: string;
}

/** The asset's picture — the first image in Photos — with a link to show it; null when it has none. */
export const getAssetPhoto = async (assetUuid: string): Promise<AssetPhoto | null> => {
  const photo = firstAssetPhoto(await listAssetFolders(assetUuid));
  if (!photo) return null;
  const { url } = await fileManagementGetFileUrl(photo.uuid);
  return { fileUuid: photo.uuid, name: photo.original_filename, url };
};
