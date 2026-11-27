"use client";

import { useIsMutating, useMutation } from "@tanstack/react-query";

import { sopDraftApi } from "@/entities/sop";

const UPLOAD_SOP_IMAGE_KEY = ["sop", "image-upload"] as const;

/**
 * `POST /core/sops/{uuid}/images` — answers the picture's `src`, which the
 * caller puts on an image node. The caller says what the user sees on a
 * failure (403 / 409 / 422 come with a sentence to show as sent).
 */
export function useUploadSopImageMutation() {
  return useMutation({
    mutationKey: UPLOAD_SOP_IMAGE_KEY,
    mutationFn: ({ sopUuid, file }: { sopUuid: string; file: File }) =>
      sopDraftApi.uploadImage(sopUuid, file),
  });
}

/** Whether a picture is being uploaded anywhere in the editor (the toolbar, a paste or a drop). */
export function useIsUploadingSopImage() {
  return useIsMutating({ mutationKey: UPLOAD_SOP_IMAGE_KEY }) > 0;
}
