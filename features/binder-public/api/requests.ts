/**
 * Thin wrappers over the generated officer-view endpoints. These hit
 * `/api/v1/public/binders/*` with NO authentication and no `X-Company-ID` —
 * the sticker's code (then the view token it opens) is the credential (the
 * request interceptor skips token-waiting for `/public/` paths, see
 * shared/api/client).
 */
import {
  fleetBindersPublicOpenDocument,
  fleetBindersPublicOpenDocuments,
  fleetBindersPublicScanCode,
} from "@/shared/api/generated/fleet-binders-public/fleet-binders-public";

export const binderPublicApi = {
  /** Resolves the code and opens a 2-hour view. Every call is logged and rate limited (10 per code per minute). */
  scan: (code: string) => fleetBindersPublicScanCode(code),
  /** The switched-on, current documents of the view, grouped. 410 once the view has closed. */
  view: (viewToken: string) => fleetBindersPublicOpenDocuments(viewToken),
  /** A signed URL to the file itself, valid 5 minutes (`expires_in: 300`). */
  document: (viewToken: string, documentType: string) =>
    fleetBindersPublicOpenDocument(viewToken, documentType),
};
