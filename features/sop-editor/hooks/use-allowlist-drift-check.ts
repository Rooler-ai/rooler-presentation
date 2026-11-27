"use client";

import { useEffect } from "react";

import { sopDraftApi } from "@/entities/sop";
import { logger } from "@/shared/lib";

import { sopAllowlistDrift } from "../model/content-allowlist";

let checked = false;

/**
 * Development only: compares the editor's schema list with the live
 * `GET /core/sops/content/allowlist` once per page load, and logs a drift — a
 * type the backend added that the editor can't hold, or one it no longer keeps.
 */
export function useAllowlistDriftCheck() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || checked) return;
    checked = true;
    sopDraftApi
      .allowlist()
      .then((server) => {
        const drift = sopAllowlistDrift(server);
        if (drift) logger.warn(`[sop-editor] the content allowlist drifted: ${drift}`);
      })
      .catch((error: unknown) => {
        logger.captureException(error, { source: "sop-editor.allowlist-check" });
      });
  }, []);
}
