/**
 * The editor's calls (`/api/v1/core/sops/{uuid}/draft…`, `…/publish`,
 * `…/images`, `…/content/allowlist`), thin over the generated client. No UI, no toasts:
 * `features/sop-editor` decides what the user sees. Backend handoff 20,
 * "Editing: one editor at a time" and "Publishing".
 */
import type {
  DraftRead,
  DraftSave,
  PublishBody,
  SopDetail,
  SopImageRead,
} from "@/shared/api/generated/models";
import {
  sopLibraryContentAllowlist,
  sopLibraryGetDraft,
  sopLibraryLockDraft,
  sopLibraryPublishSop,
  sopLibrarySaveDraft,
  sopLibraryUploadSopImage,
} from "@/shared/api/generated/sop-library/sop-library";

/** The draft in one language: TipTap JSON, its `revision` (0 = never saved), who holds the lock. */
export type SopDraft = DraftRead;
export type SopDraftSave = DraftSave;
export type SopPublishBody = PublishBody;
/** An uploaded picture: `src` (`/api/v1/public/sop-images/{uuid}`, relative) goes on the image node as is. */
export type SopImage = SopImageRead;

/** `GET …/content/allowlist` — the node / mark types and attributes the backend keeps. */
export interface SopContentAllowlist {
  nodes: Record<string, string[]>;
  marks: Record<string, string[]>;
  rule_kinds: string[];
}

export const sopDraftApi = {
  /** The draft (`revision` 0 = not saved yet; it starts from the latest version). */
  get: (sopUuid: string, language: string) => sopLibraryGetDraft(sopUuid, { language }),
  /** Autosave: 409 when `base_revision` is stale or someone else holds the lock; renews the lock. */
  save: (sopUuid: string, body: SopDraftSave) => sopLibrarySaveDraft(sopUuid, body),
  /** Take the 2-minute edit lock (409 when someone else holds it); answers the draft. */
  take: (sopUuid: string, language: string) =>
    sopLibraryLockDraft(sopUuid, { language, action: "take" }),
  release: (sopUuid: string, language: string) =>
    sopLibraryLockDraft(sopUuid, { language, action: "release" }),
  /**
   * The release for a page being hidden or closed: a `keepalive` fetch, so
   * the browser still sends it after the page is gone (best effort — an
   * unrenewed lock frees itself after 2 minutes anyway).
   */
  releaseOnExit: (sopUuid: string, language: string) =>
    sopLibraryLockDraft(
      sopUuid,
      { language, action: "release" },
      { adapter: "fetch", fetchOptions: { keepalive: true } },
    ),
  /** Publish the draft as a new version; answers the SOP. */
  publish: (sopUuid: string, body: SopPublishBody): Promise<SopDetail> =>
    sopLibraryPublishSop(sopUuid, body),
  /**
   * `POST …/images` (multipart `file`): PNG / JPG / WebP / GIF up to 5 MB, the
   * SOP's editors only — 403 otherwise, 409 on a retired SOP, 422 for a wrong
   * type, an empty or a too-large file (BAC-536).
   */
  uploadImage: (sopUuid: string, file: File): Promise<SopImage> =>
    sopLibraryUploadSopImage(sopUuid, { file }),
  allowlist: () => sopLibraryContentAllowlist() as Promise<SopContentAllowlist>,
};
