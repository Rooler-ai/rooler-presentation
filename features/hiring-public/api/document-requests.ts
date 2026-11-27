/**
 * The person's document request page (`/api/v1/public/hiring/document-requests/{token}`).
 * No login — the link token is the credential. Kept apart from `requests.ts` /
 * `query-keys.ts` so the slice's shared files stay untouched.
 */
import {
  hrHiringPublicAnswerRequestedInfo,
  hrHiringPublicOpenDocumentRequests,
  hrHiringPublicUploadRequestedDocument,
} from "@/shared/api/generated/hr-hiring-public/hr-hiring-public";
import type { PublicInfoAnswer } from "@/shared/api/generated/models";

import { hiringPublicKeys } from "./query-keys";

export const documentRequestKeys = {
  page: (token: string) => [...hiringPublicKeys.all, "document-requests", token] as const,
};

export const documentRequestsApi = {
  /** Company, first name and this case's open requests. Records an open on the token. */
  load: (token: string) => hrHiringPublicOpenDocumentRequests(token),
  /** One file for a file request (PDF, JPG or PNG; 20 MB). The generated call sets the multipart type. */
  upload: (token: string, requestUuid: string, file: File) =>
    hrHiringPublicUploadRequestedDocument(token, requestUuid, { file }),
  /** Typed answers: license number + state, SSN or date of birth. */
  answer: (token: string, requestUuid: string, body: PublicInfoAnswer) =>
    hrHiringPublicAnswerRequestedInfo(token, requestUuid, body),
};
