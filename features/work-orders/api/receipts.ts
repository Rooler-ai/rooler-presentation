import {
  fileManagementListFilesAndFolders,
  fileManagementUploadFile,
} from "@/shared/api/generated/file-management/file-management";

import {
  findReceiptsFolder,
  WORK_ORDER_FILES_OWNER_TYPE,
  WORK_ORDER_RECEIPTS_FOLDER,
} from "../model/payments";

/**
 * Put a payment's receipt on the work order, in its Receipts system folder
 * (BAC-522 Q12), and return the file's uuid for `proof_file_uuid`. The
 * generated client is called directly, as the inventory and claim uploads do —
 * a feature may not import the files feature.
 */
export const uploadWorkOrderReceipt = async (
  workOrderUuid: string,
  file: File,
): Promise<string> => {
  const listing = await fileManagementListFilesAndFolders({
    owner_type: WORK_ORDER_FILES_OWNER_TYPE,
    owner_uuid: workOrderUuid,
    page: 1,
    limit: 100,
  });
  const folder = findReceiptsFolder(listing.folders);
  if (!folder) {
    throw new Error(`The work order has no ${WORK_ORDER_RECEIPTS_FOLDER} folder.`);
  }
  const uploaded = await fileManagementUploadFile({
    owner_type: WORK_ORDER_FILES_OWNER_TYPE,
    owner_uuid: workOrderUuid,
    folder_uuid: folder.uuid,
    files: [file],
  });
  const stored = uploaded.files[0];
  if (!stored) throw new Error("The receipt upload returned no file.");
  return stored.uuid;
};
