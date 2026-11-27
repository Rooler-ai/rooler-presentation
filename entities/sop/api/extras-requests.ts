/**
 * The phase-3 calls (backend handoff 22): translations, the next version's
 * attachments and the SOP's links, thin over the generated client. No UI, no
 * toasts.
 */
import type {
  AttachmentCreate,
  AttachmentRead,
  DraftRead,
  LinkRead,
  LinkWrite,
  SopDetail,
  TranslationStart,
} from "@/shared/api/generated/models";
import {
  sopLibraryAddAttachment,
  sopLibraryPublishTranslation,
  sopLibraryRemoveAttachment,
  sopLibrarySetLinks,
  sopLibraryStartTranslation,
} from "@/shared/api/generated/sop-library/sop-library";

/**
 * An AI draft of a long SOP goes in several calls at once and may take up to
 * 75 seconds on the backend — longer than the client's default timeout.
 */
const AI_DRAFT_TIMEOUT_MS = 120_000;

export const sopExtrasApi = {
  /**
   * `POST …/translations/{language}/draft` — the newest published version's
   * text to translate, or `with_ai` an AI draft. 409 when a draft in that
   * language exists (`replace: true` starts over) or someone edits it; 502
   * when the AI couldn't draft it.
   */
  startTranslation: (
    sopUuid: string,
    language: string,
    body: TranslationStart,
  ): Promise<DraftRead> =>
    sopLibraryStartTranslation(sopUuid, language, body, { timeout: AI_DRAFT_TIMEOUT_MS }),
  /** `POST …/translations/{language}/publish` — answers the SOP in that language. */
  publishTranslation: (sopUuid: string, language: string): Promise<SopDetail> =>
    sopLibraryPublishTranslation(sopUuid, language),
  /** `POST …/attachments` — goes out with the next published version. */
  addAttachment: (sopUuid: string, body: AttachmentCreate): Promise<AttachmentRead> =>
    sopLibraryAddAttachment(sopUuid, body),
  /** `DELETE …/attachments/{uuid}` — 409 for one a published version keeps. */
  removeAttachment: (sopUuid: string, attachmentUuid: string) =>
    sopLibraryRemoveAttachment(sopUuid, attachmentUuid),
  /** `PUT …/links` — replaces the whole list; answers it. */
  setLinks: (sopUuid: string, links: LinkWrite[]): Promise<LinkRead[]> =>
    sopLibrarySetLinks(sopUuid, { links }),
};
