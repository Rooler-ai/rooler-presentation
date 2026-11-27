import { listComplianceFolderFiles, updateComplianceFile } from "./compliance-files";

/** Compliance API facade for the feature public API. */
export const complianceApi = {
  listFolderFiles: listComplianceFolderFiles,
  updateFile: updateComplianceFile,
};

export { complianceKeys } from "./query-keys";
