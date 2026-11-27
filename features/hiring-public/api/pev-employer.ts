/**
 * The previous employer's answer page (`/api/v1/public/pev-response/{token}`).
 * No login: the link token plus an emailed code, which opens a 30-minute page
 * session sent back as `X-Page-Session` on the page read, the submit and the
 * two PDFs. Kept apart from `requests.ts` / `query-keys.ts` so the slice's
 * shared files stay untouched.
 */

import {
  hrHiringPublicDownloadPevEmployerCopy,
  hrHiringPublicDownloadPevEmployerRelease,
  hrHiringPublicOpenPevEmployerPage,
  hrHiringPublicSendPevEmployerCode,
  hrHiringPublicSubmitPevEmployerAnswer,
  hrHiringPublicVerifyPevEmployerCode,
} from "@/shared/api/generated/hr-hiring-public/hr-hiring-public";
import type { BodyHrHiringPublicSubmitPevEmployerAnswer } from "@/shared/api/generated/models";
import { readBlobErrorBody } from "@/shared/lib";

import { PEV_SESSION_HEADER } from "../model/pev-employer";
import { hiringPublicKeys } from "./query-keys";

export const pevEmployerKeys = {
  page: (token: string) => [...hiringPublicKeys.all, "pev-response", token] as const,
};

const withSession = (session: string | null) =>
  session ? { headers: { [PEV_SESSION_HEADER]: session } } : undefined;

/** Both PDFs answer with the bytes themselves (no storage redirect). */
async function pdf(request: Promise<unknown>): Promise<Blob> {
  try {
    return (await request) as Blob;
  } catch (error) {
    await readBlobErrorBody(error);
    throw error;
  }
}

export const pevEmployerApi = {
  /** The state and the masked email; with a live session the summary or the confirmation. Records an open. */
  open: (token: string, session: string | null) =>
    hrHiringPublicOpenPevEmployerPage(token, withSession(session)),
  /** Email a 6-digit code (15 minutes; one a minute, five a day). */
  sendCode: (token: string) => hrHiringPublicSendPevEmployerCode(token),
  /** Check the code; returns the page session and the summary. Five wrong codes lock the link. */
  verify: (token: string, code: string) => hrHiringPublicVerifyPevEmployerCode(token, { code }),
  /**
   * `options` replaces the generated config's headers wholesale, so the multipart
   * type rides along — else the client's default `application/json` turns the
   * FormData into JSON and every field arrives empty.
   */
  submit: (token: string, session: string, body: BodyHrHiringPublicSubmitPevEmployerAnswer) =>
    hrHiringPublicSubmitPevEmployerAnswer(token, body, {
      headers: { "Content-Type": "multipart/form-data", [PEV_SESSION_HEADER]: session },
    }),
  copyPdf: (token: string, session: string) =>
    pdf(
      hrHiringPublicDownloadPevEmployerCopy(token, {
        ...withSession(session),
        responseType: "blob",
      }),
    ),
  releasePdf: (token: string, session: string) =>
    pdf(
      hrHiringPublicDownloadPevEmployerRelease(token, {
        ...withSession(session),
        responseType: "blob",
      }),
    ),
};
