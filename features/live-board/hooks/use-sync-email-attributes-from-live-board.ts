import { useEffect } from "react";
import { logger } from "@/shared/lib";
import type { LiveBoardListResponse } from "@/features/live-board/model/types";
import { applyLiveBoardEmailAttributesToStore } from "../lib/sync-email-attributes-from-live-board";

/**
 * Keeps global email-attributes store in sync when live-board payload includes embedded attributes.
 * Pass one page or many (infinite scroll) — pages are applied in order.
 */
export const useSyncEmailAttributesFromLiveBoard = (
  pages: LiveBoardListResponse[] | undefined,
): void => {
  useEffect(() => {
    if (!pages?.length) return;
    try {
      for (const page of pages) {
        applyLiveBoardEmailAttributesToStore(page);
      }
    } catch (error) {
      // A local store apply, not a request: this is its only report. The board
      // itself is unaffected — only the email chips stay stale.
      logger.captureException(error, {
        source: "live-board/sync-email-attributes",
        pages: pages.length,
      });
    }
  }, [pages]);
};
