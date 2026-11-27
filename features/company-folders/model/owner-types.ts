import type { FileManagementCompanyFoldersListFoldersParams } from "@/shared/api/generated/models";

/**
 * A document category the file manager keeps folders for — the entity type the
 * files belong to. Sourced from the list endpoint's own `owner_type` enum so a
 * new category on the backend fails typecheck here instead of silently missing
 * a tab.
 */
export type CompanyFolderOwnerType = NonNullable<
  FileManagementCompanyFoldersListFoldersParams["owner_type"]
>;

export interface CompanyFolderOwnerTypeOption {
  value: CompanyFolderOwnerType;
  label: string;
}

/** Tab order: people first, then equipment, then the paperwork around them. */
export const COMPANY_FOLDER_OWNER_TYPES: readonly CompanyFolderOwnerTypeOption[] = [
  { value: "drivers", label: "Drivers" },
  { value: "trucks", label: "Trucks" },
  { value: "trailers", label: "Trailers" },
  { value: "loads", label: "Loads" },
  { value: "brokers", label: "Brokers" },
  { value: "vendors", label: "Vendors" },
  { value: "claims", label: "Claims" },
  { value: "inspections", label: "Inspections" },
];

export const ownerTypeLabel = (ownerType: CompanyFolderOwnerType): string =>
  COMPANY_FOLDER_OWNER_TYPES.find((option) => option.value === ownerType)?.label ?? ownerType;

// The plain company tree (`owner_type` NULL) still exists on the API but has
// no consumer screen — its "Company" tab was dropped 2026-09-02 (BAC-380 left
// the question with product; nothing ever listed those folders' files).
export type CompanyFoldersTab = CompanyFolderOwnerType;

/** `?tab=` query param the Folder management page keeps the active tab in. */
export const COMPANY_FOLDERS_TAB_PARAM = "tab";

export const COMPANY_FOLDERS_DEFAULT_TAB: CompanyFoldersTab = "drivers";

export const COMPANY_FOLDERS_TABS: readonly { value: CompanyFoldersTab; label: string }[] =
  COMPANY_FOLDER_OWNER_TYPES;

export const isCompanyFoldersTab = (value: string | null): value is CompanyFoldersTab =>
  COMPANY_FOLDERS_TABS.some((tab) => tab.value === value);
