import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { complianceApi } from "../api";
import { complianceKeys } from "../api/query-keys";
import type { ComplianceFile } from "../model";

/**
 * Files inside a folder for a specific owner. Fetches only when both a folder
 * and its owner are selected (modal open) — files are never loaded ahead of time.
 */
export const useComplianceFolderFilesQuery = (
  folderUuid: string | null,
  ownerUuid: string | null,
) => {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: complianceKeys.files(scopeKey, folderUuid ?? "", ownerUuid ?? ""),
    queryFn: () => complianceApi.listFolderFiles(folderUuid!, ownerUuid!),
    enabled: Boolean(scopeKey) && Boolean(folderUuid) && Boolean(ownerUuid),
  });

  const files: ComplianceFile[] = query.data?.items ?? [];

  return { ...query, files };
};
