import {
  fileManagementCreateNewFolder,
  fileManagementListFilesAndFolders,
  fileManagementUploadFile,
  fileManagementGetFileUrl,
  fileManagementDeleteFilePermanently,
} from "@/shared/api/generated/file-management/file-management";
import type {
  FileManagementListFilesAndFoldersParams,
  FileManagerListResponse,
  FileUploadResponse,
  FileRead as File,
  FolderRead as Folder,
} from "@/shared/api/generated/models";

export type { File, Folder };

/**
 * Owner keys accepted by file-management. Use the **plural** form: the backend
 * rejects the singular with "Invalid owner specified". The singular members
 * are kept only because callers elsewhere in the codebase still type them; they
 * are not valid on the wire.
 */
export type OwnerType =
  | "load"
  | "loads"
  | "driver"
  | "drivers"
  | "truck"
  | "trucks"
  | "trailer"
  | "trailers"
  | "broker"
  | "brokers"
  | "work_orders"
  | "candidates"
  | "transactions"
  | "fuel_cards"
  | "inspections"
  | "claims"
  // Unconfirmed as of the Add-vendor wizard's Documents step: not registered
  // in the backend's file-management owner-type union as of the last check
  // (see `vendor-detail-page-tabs.ts`, written before the owner-operator
  // work landed). `EntityDocumentsStep` renders a plain inline error on a
  // rejected fetch rather than crashing, so this is safe to carry even if
  // still unsupported — remove this comment once confirmed either way.
  | "vendors"
  // Registered backend-side 2026-09-05 with the company/organization API
  // cleanup: system folders Authority Documents / Insurance / Contracts /
  // Other. Fenced by the `?company=` SELECTION (`X-Company-IDs`): an
  // `owner_uuid` outside it is a 404, so a Documents block for a company
  // renders only for a selected company (`useSelectedCompanies()`).
  //
  // Uploads and folder creates carry no `company_uuid` — the file is stamped
  // from its owner — and they are allowed on POOL drivers / trucks / trailers
  // (an owner with no company), so nothing here, nor in the panels, gates an
  // upload on the owner's company.
  | "companies"
  // Crashes (BAC-497, 2026-11-04): system folders Police report / Photos /
  // Video / Insurer forms / Other, crash-namespaced names (`crash_photos`); an
  // upload into one acts as the crash upload (the folder is the kind).
  | "carrier_crashes"
  // A dispatcher (an organization member), keyed by the member's USER uuid
  // (BAC-518, 2026-11-06): system folders Contracts / Certificates / Other
  // (`dispatcher_contracts`, …), org-level like the member; the files stay
  // readable after the member stops dispatching.
  | "dispatchers"
  // An inventory asset (BAC-521, 2026-11-11): org-level system folders Photos /
  // Receipts / Other (`asset_photos`, `asset_receipts`, `asset_other`); the
  // first image in Photos is the asset page's picture.
  | "inventory_assets";

export const filesApi = {
  list: (params: { ownerType: OwnerType; ownerUuid: string }) =>
    fileManagementListFilesAndFolders({
      owner_type: params.ownerType,
      owner_uuid: params.ownerUuid,
      page: 1,
      limit: 100,
    } as FileManagementListFilesAndFoldersParams) as Promise<FileManagerListResponse>,

  upload: (params: {
    ownerType: OwnerType;
    ownerUuid: string;
    folderUuid: string;
    files: globalThis.File[];
  }) =>
    fileManagementUploadFile({
      owner_type: params.ownerType,
      owner_uuid: params.ownerUuid,
      folder_uuid: params.folderUuid,
      files: params.files,
    }) as Promise<FileUploadResponse>,

  /**
   * Owners whose folders the backend provisions (loads, drivers, …) never need
   * this. It exists for owner types with no system folders: an upload has to
   * land somewhere, so the first upload creates the folder.
   */
  createFolder: (params: { ownerType: OwnerType; ownerUuid: string; name: string }) =>
    fileManagementCreateNewFolder({
      name: params.name,
      owner_type: params.ownerType,
      owner_uuid: params.ownerUuid,
    }),

  /**
   * Presigned link that *renders* the file — for opening a preview in a tab.
   * To save a file use `downloadStoredFile` (`@/shared/lib`), which signs the
   * attachment disposition; this link would write the storage key as the name.
   */
  getFileViewUrl: (fileUuid: string) => fileManagementGetFileUrl(fileUuid),

  deleteFile: (fileUuid: string) => fileManagementDeleteFilePermanently(fileUuid),
};
