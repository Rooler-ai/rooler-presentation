"use client";

import { useCallback, useState } from "react";

import { fileManagementGetFileUrl } from "@/shared/api/generated/file-management/file-management";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

/**
 * Open a close-out file (repair proof, the signed report) in a new tab.
 * Browsers block a tab opened after an await, so the tab opens inside the
 * click and is pointed at the signed link once it arrives — closed again if
 * the link can't be had. `openingUuid` is the file in flight.
 */
export function useOpenCloseOutFile() {
  const [openingUuid, setOpeningUuid] = useState<string | null>(null);

  const open = useCallback(async (fileUuid: string, name: string) => {
    setOpeningUuid(fileUuid);
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const { url } = await fileManagementGetFileUrl(fileUuid);
      if (tab) tab.location.href = url;
      else window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      tab?.close();
      logger.captureException(error, { source: "inspection/close-out/open-file" });
      showApiErrorToast(error, `Couldn't open ${name}.`);
    } finally {
      setOpeningUuid(null);
    }
  }, []);

  return { open, openingUuid };
}
