/**
 * The candidate's adverse action notice (`/api/v1/public/hiring/adverse-actions/{token}`).
 * No login: the `adverse_action` link token (60 days, one per notice kind) is the
 * credential. Kept apart from `requests.ts` / `query-keys.ts` so the slice's
 * shared files stay untouched.
 */
import {
  hrHiringPublicDisputeNotice,
  hrHiringPublicDownloadNotice,
  hrHiringPublicOpenNotice,
} from "@/shared/api/generated/hr-hiring-public/hr-hiring-public";
import { readBlobErrorBody } from "@/shared/lib";

import type { DisputeValues } from "../model/adverse-action";
import { toDisputeBody } from "../model/adverse-action";
import { hiringPublicKeys } from "./query-keys";

export const adverseActionKeys = {
  notice: (token: string) => [...hiringPublicKeys.all, "adverse-action", token] as const,
};

export const adverseActionApi = {
  /** The notice summary. Every read records an open on the notice's delivery proof. */
  open: (token: string) => hrHiringPublicOpenNotice(token),
  /** Pre-adverse only, inside the waiting period; returns the page with the clock paused. 409 otherwise. */
  dispute: (token: string, values: DisputeValues) =>
    hrHiringPublicDisputeNotice(token, toDisputeBody(values)),
  /**
   * The notice package exactly as sent — the bytes themselves (no storage
   * redirect). Fetched as a blob so a 404 ("The notice PDF isn't available…")
   * reaches the toast instead of opening raw JSON in a tab.
   */
  noticePdf: async (token: string): Promise<Blob> => {
    try {
      return (await hrHiringPublicDownloadNotice(token, { responseType: "blob" })) as Blob;
    } catch (error) {
      await readBlobErrorBody(error);
      throw error;
    }
  },
};
