/**
 * Company folders feature — public API.
 * Company-scoped folder structure management (Company Settings) — create,
 * rename, delete, nest the company's own folders, and manage each document
 * category (BAC-380): Rooler's system folders stay locked, the company's own
 * category folders appear on the Documents tab of every entity of that type.
 * No file browsing: the API has no "list files" endpoint, only upload, which
 * is out of scope for this feature.
 */
export { CompanyFolderTree } from "./ui";
export {
  COMPANY_FOLDERS_DEFAULT_TAB,
  COMPANY_FOLDERS_TAB_PARAM,
  COMPANY_FOLDERS_TABS,
  isCompanyFoldersTab,
  type CompanyFoldersTab,
  type CompanyFolderOwnerType,
} from "./model/owner-types";
export { companyFoldersApi, companyFoldersKeys } from "./api";
export {
  useCompanyFolderDetailQuery,
  useCompanyRootFoldersQuery,
  useCreateCompanyFolderMutation,
  useDeleteCompanyFolderMutation,
  useUpdateCompanyFolderMutation,
} from "./hooks";
