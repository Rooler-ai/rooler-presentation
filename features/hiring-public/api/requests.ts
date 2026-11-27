/**
 * Thin wrappers over the generated public hiring endpoints. These hit
 * `/api/v1/public/hiring/*` with NO authentication — the link token in the path
 * is the candidate's credential (the request interceptor skips token-waiting for
 * `/public/` paths, see shared/api/client).
 */
import {
  hrHiringPublicAuthorizeShare,
  hrHiringPublicGetDraft,
  hrHiringPublicGetForm,
  hrHiringPublicLoadConsentPacket,
  hrHiringPublicMarkDocumentRead,
  hrHiringPublicOpenApplyPage,
  hrHiringPublicPrivacyNotice,
  hrHiringPublicSetDocumentAcceptance,
  hrHiringPublicOpenApplication,
  hrHiringPublicReview,
  hrHiringPublicSaveDraft,
  hrHiringPublicSign,
  hrHiringPublicSignConsents,
  hrHiringPublicStartApplication,
  hrHiringPublicUploadFile,
} from "@/shared/api/generated/hr-hiring-public/hr-hiring-public";
import type {
  PublicAcceptance,
  PublicApplyCreate,
  HrHiringPublicOpenApplyPageParams,
  HrHiringPublicStartApplicationParams,
} from "@/shared/api/generated/models";
import { resolveApiUrl } from "@/shared/api/resolve-api-url";

import type {
  ApplicationDraft,
  ApplicationDraftSaved,
  ApplicationReview,
  ApplicationStart,
  ApplicationValues,
} from "../model/application-form";

// `NEXT_PUBLIC_BASE_URL` already ends in `/api/v1/`, so the path is resolved
// against the API's origin (`resolveApiUrl`), not appended to the base.
const consentsUrl = (token: string) => resolveApiUrl(`/api/v1/public/hiring/consents/${token}`);

export const hiringPublicApi = {
  /** Quick apply (`?src=` a tracked link, `?ref=` a referral code) — a New lead, nothing more. */
  quickApply: {
    /** The apply page: carrier branding, consent wording/version, the position list. Records an open. */
    getPage: (companyUuid: string, params?: HrHiringPublicOpenApplyPageParams) =>
      hrHiringPublicOpenApplyPage(companyUuid, params),
    start: (
      companyUuid: string,
      body: PublicApplyCreate,
      params?: HrHiringPublicStartApplicationParams,
    ) => hrHiringPublicStartApplication(companyUuid, body, params),
    /** The company's current privacy notice ("How we use your information"): `{title, version, body}`. */
    getPrivacyNotice: (companyUuid: string) => hrHiringPublicPrivacyNotice(companyUuid),
  },
  consents: {
    /** The packet: carrier, the candidate strip, the documents and what is read / ticked. Records a view. */
    load: (token: string) => hrHiringPublicLoadConsentPacket(token),
    /** The document's text was seen to its end — unlocks the tick on a gated document. */
    markRead: (token: string, docKey: string, timeOnDocumentMs: number) =>
      hrHiringPublicMarkDocumentRead(token, docKey, { time_on_document_ms: timeOnDocumentMs }),
    /** Tick / untick one document (FCRA's state-copy box rides in `extra`). Returns the packet. */
    setAcceptance: (token: string, docKey: string, body: PublicAcceptance) =>
      hrHiringPublicSetDocumentAcceptance(token, docKey, body),
    sign: (token: string) => hrHiringPublicSignConsents(token, { signature_intent: true }),
    /**
     * Link targets on the API origin, never fetched: both answer with a redirect
     * to storage (and the policy open is recorded on the e-sign evidence).
     */
    policyPdfUrl: (token: string) => `${consentsUrl(token)}/policy.pdf`,
    signedPdfUrl: (token: string) => `${consentsUrl(token)}/signed.pdf`,
  },
  /*
   * The driver application. The generated client types the page / completeness /
   * review items as open dicts; the casts to the model's shapes happen here only.
   * The form definition comes typed (`FormDefinitionRead`).
   */
  applications: {
    /** Start page: carrier, existing-draft notice, completeness, the 16 pages, share text. Records an open. */
    open: async (token: string) =>
      (await hrHiringPublicOpenApplication(token)) as unknown as ApplicationStart,
    form: (token: string) => hrHiringPublicGetForm(token),
    /** 404 "Start your application first." until the share box was ticked. */
    draft: async (token: string) =>
      (await hrHiringPublicGetDraft(token)) as unknown as ApplicationDraft,
    authorizeShare: (token: string, textVersion: string) =>
      hrHiringPublicAuthorizeShare(token, { authorize: true, text_version: textVersion }),
    /** Autosave one page; field errors come back per key and never block the save. */
    saveDraft: async (
      token: string,
      body: { page: number; values: ApplicationValues; current_page: number },
    ) => (await hrHiringPublicSaveDraft(token, body)) as unknown as ApplicationDraftSaved,
    /**
     * The same autosave as a `keepalive` fetch, for a page being hidden or closed:
     * it outlives the page (axios cannot), so the last answers still land. Same
     * URL as the client (`resolveApiUrl` over its base) and the same body; no
     * auth — the token is the credential. Resolves to the response (or rejects)
     * only while the page is still alive.
     */
    saveDraftOnExit: (
      token: string,
      body: { page: number; values: ApplicationValues; current_page: number },
    ) =>
      fetch(resolveApiUrl(`/api/v1/public/hiring/applications/${token}/draft`), {
        method: "PATCH",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    upload: (token: string, docType: string, file: File) =>
      hrHiringPublicUploadFile(token, { doc_type: docType, file }),
    review: async (token: string) =>
      (await hrHiringPublicReview(token)) as unknown as ApplicationReview,
    sign: (token: string, certificationVersion: string, typedSignature: string) =>
      hrHiringPublicSign(token, {
        certification_version: certificationVersion,
        signature_intent: true,
        typed_signature: typedSignature,
      }),
  },
};
