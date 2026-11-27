"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  sopExtrasApi,
  sopKeys,
  type SopAttachmentKind,
  type SopDetail,
  type SopLink,
  type SopLinkWrite,
} from "@/entities/sop";
import { useScopeKey } from "@/shared/tenancy";

import { uploadSopFile, type SopFileOwner } from "./sop-file-upload";

/** The folder an attachment's file is kept in, on its company. */
const ATTACHMENT_FOLDER_NAME = "SOP attachments";

/** Marks the SOP's reads (every language) stale: the write answered something else than the SOP. */
function useInvalidateSop() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (sopUuid: string) =>
    queryClient.invalidateQueries({ queryKey: sopKeys.detail(scopeKey, sopUuid) });
}

/**
 * `POST …/translations/{language}/draft` — start a translation of the newest
 * version (`with_ai`: an AI draft, up to ~75 s; `replace`: start over a
 * draft that exists). Answers the draft; the SOP's `drafts` are read again.
 * The caller routes the refusals (`translationStartProblem`) and opens the
 * editor.
 */
export function useStartTranslationMutation() {
  const invalidate = useInvalidateSop();
  return useMutation({
    mutationKey: ["sop", "translation", "start"],
    mutationFn: ({
      sopUuid,
      language,
      withAi,
      replace,
    }: {
      sopUuid: string;
      language: string;
      withAi: boolean;
      replace?: boolean;
    }) =>
      sopExtrasApi.startTranslation(sopUuid, language, {
        with_ai: withAi,
        ...(replace ? { replace: true } : {}),
      }),
    onSuccess: (_draft, { sopUuid }) => invalidate(sopUuid),
  });
}

/**
 * "Add attachment": a file goes up first (into the company's "SOP
 * attachments" folder), then `POST …/attachments` with its `file_uuid`; a
 * link is sent as its `url`. It goes out with the next published version.
 */
export function useAddSopAttachmentMutation() {
  const invalidate = useInvalidateSop();
  return useMutation({
    mutationKey: ["sop", "attachment", "add"],
    mutationFn: async ({
      sopUuid,
      kind,
      title,
      url,
      file,
      fileOwner,
    }: {
      sopUuid: string;
      kind: SopAttachmentKind;
      title: string;
      url?: string;
      file?: File;
      fileOwner?: SopFileOwner;
    }) => {
      if (file && fileOwner) {
        const fileUuid = await uploadSopFile(fileOwner, ATTACHMENT_FOLDER_NAME, file);
        return sopExtrasApi.addAttachment(sopUuid, { kind, title, file_uuid: fileUuid });
      }
      return sopExtrasApi.addAttachment(sopUuid, { kind, title, url: url ?? null });
    },
    onSuccess: (_attachment, { sopUuid }) => invalidate(sopUuid),
  });
}

/** `DELETE …/attachments/{uuid}` — 409 for one a published version keeps (`showDeleteErrorToast`). */
export function useRemoveSopAttachmentMutation() {
  const invalidate = useInvalidateSop();
  return useMutation({
    mutationKey: ["sop", "attachment", "remove"],
    mutationFn: ({ sopUuid, attachmentUuid }: { sopUuid: string; attachmentUuid: string }) =>
      sopExtrasApi.removeAttachment(sopUuid, attachmentUuid),
    onSuccess: (_result, { sopUuid }) => invalidate(sopUuid),
  });
}

/**
 * `PUT …/links` — the whole list. The answer (labels filled in from the
 * targets) goes on the SOP's read at once; the other languages' reads are
 * marked stale.
 */
export function useSetSopLinksMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["sop", "links", "set"],
    mutationFn: ({ sopUuid, links }: { sopUuid: string; links: SopLinkWrite[] }) =>
      sopExtrasApi.setLinks(sopUuid, links),
    onSuccess: (links: SopLink[], { sopUuid }) => {
      const detailKey = sopKeys.detail(scopeKey, sopUuid);
      queryClient.setQueryData<SopDetail>(detailKey, (sop) => (sop ? { ...sop, links } : sop));
      void queryClient.invalidateQueries({ queryKey: detailKey });
    },
  });
}
