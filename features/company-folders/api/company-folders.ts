import {
  fileManagementCompanyFoldersCreateFolder,
  fileManagementCompanyFoldersDeleteFolder,
  fileManagementCompanyFoldersGetFolder,
  fileManagementCompanyFoldersListFolders,
  fileManagementCompanyFoldersUpdateFolder,
} from "@/shared/api/generated/file-management-company-folders/file-management-company-folders";
import type {
  CompanyFolderCreate,
  CompanyFolderRead,
  CompanyFolderUpdate,
} from "@/shared/api/generated/models";
import { fetchAllPages } from "@/shared/api/pagination";

import type { CompanyFolderOwnerType } from "../model/owner-types";

/** A folder's direct children — the endpoint paginates, so this drains every page. */
async function listChildren(parentUuid: string): Promise<CompanyFolderRead[]> {
  return fetchAllPages((pagination) =>
    fileManagementCompanyFoldersListFolders({ parent_uuid: parentUuid, ...pagination }),
  );
}

/**
 * One document category's root folders (`?owner_type=`, mutually exclusive
 * with `parent_uuid`): Rooler's system set plus the company's own category
 * folders (BAC-380), one list — told apart by `is_system`. System folders
 * never have children; custom ones nest via `listChildren`.
 */
async function listCategoryFolders(
  ownerType: CompanyFolderOwnerType,
): Promise<CompanyFolderRead[]> {
  return fetchAllPages((pagination) =>
    fileManagementCompanyFoldersListFolders({ owner_type: ownerType, ...pagination }),
  );
}

export const companyFoldersApi = {
  listChildren,
  listCategoryFolders,
  /** Detail row — the only place `files_count` / `owners_count` are filled (pre-delete warning). */
  getFolder: (folderUuid: string) => fileManagementCompanyFoldersGetFolder(folderUuid),
  create: (data: CompanyFolderCreate) => fileManagementCompanyFoldersCreateFolder(data),
  update: (folderUuid: string, data: CompanyFolderUpdate) =>
    fileManagementCompanyFoldersUpdateFolder(folderUuid, data),
  remove: (folderUuid: string) => fileManagementCompanyFoldersDeleteFolder(folderUuid),
};
