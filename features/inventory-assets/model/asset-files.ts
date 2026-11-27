import type { FileRead, FolderRead } from "@/shared/api/generated/models";

/*
 * An asset's files (BAC-521, ask 4): the file manager takes `inventory_assets`
 * as an owner type, with three system folders per organization — Photos,
 * Receipts, Other. The first image in Photos (the listing is oldest first) is
 * the asset page's picture; to change it, delete that one in Documents › Photos.
 */

export const ASSET_FILES_OWNER_TYPE = "inventory_assets";

export const ASSET_FOLDER = {
  photos: "asset_photos",
  receipts: "asset_receipts",
  other: "asset_other",
} as const;

export type AssetFolderKey = (typeof ASSET_FOLDER)[keyof typeof ASSET_FOLDER];

/** The Documents tab's tile order. */
export const ASSET_FOLDER_ORDER: readonly AssetFolderKey[] = [
  ASSET_FOLDER.photos,
  ASSET_FOLDER.receipts,
  ASSET_FOLDER.other,
];

/** "Asset Photos" / "asset_photos" → "asset_photos". */
const folderKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, "_");

export const findAssetFolder = (
  folders: readonly FolderRead[],
  key: AssetFolderKey,
): FolderRead | null => folders.find((folder) => folderKey(folder.name) === key) ?? null;

const IMAGE_NAME = /\.(png|jpe?g|webp|gif|heic)$/i;

/** By its MIME type, else by its name (a browser sometimes sends none). */
export const isImage = (type: string | null | undefined, name: string): boolean =>
  type ? type.toLowerCase().startsWith("image/") : IMAGE_NAME.test(name);

const NOT_DRAWN = /(heic|heif|tiff?)$/i;

/**
 * An image a browser shows in an `<img>`: an iPhone's HEIC and a scanner's
 * TIFF are images, but most browsers draw neither.
 */
export const isDisplayableImage = (type: string | null | undefined, name: string): boolean =>
  isImage(type, name) && !NOT_DRAWN.test(type ? type.toLowerCase() : name.toLowerCase());

/**
 * What the Add dialog's well takes (Figma 6804:88250, "PDF, JPG or PNG") — by
 * type, and by extension for a file the browser gives no type.
 */
export const ASSET_FILES_ACCEPT = "application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png";

/** What the photo card's picker takes — the formats every browser draws. */
export const ASSET_PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

/** The asset's picture: the first image in Photos a browser can draw, as the backend lists them. */
export const firstAssetPhoto = (folders: readonly FolderRead[]): FileRead | null =>
  findAssetFolder(folders, ASSET_FOLDER.photos)?.files?.find((file) =>
    isDisplayableImage(file.content_type, file.original_filename),
  ) ?? null;

/** Where a picked file goes: a picture to Photos, anything else (a PDF receipt) to Receipts. */
export const assetUploadFolder = (file: { type: string; name: string }): AssetFolderKey =>
  isImage(file.type, file.name) ? ASSET_FOLDER.photos : ASSET_FOLDER.receipts;

/** The picked files by the folder each goes to, in pick order. */
export const groupAssetUploads = <T extends { type: string; name: string }>(
  files: readonly T[],
): Map<AssetFolderKey, T[]> => {
  const groups = new Map<AssetFolderKey, T[]>();
  for (const file of files) {
    const key = assetUploadFolder(file);
    groups.set(key, [...(groups.get(key) ?? []), file]);
  }
  return groups;
};
