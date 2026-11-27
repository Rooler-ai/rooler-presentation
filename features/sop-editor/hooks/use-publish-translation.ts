"use client";

import { useMutation } from "@tanstack/react-query";

import { sopExtrasApi, useApplySopDetail } from "@/entities/sop";

/**
 * `POST /core/sops/{uuid}/translations/{language}/publish` — the language's
 * draft becomes the translation of the version it started from; answers the
 * SOP in that language, put in that read's cache. The caller toasts and
 * navigates; a 422 ("still the English text") is said as sent.
 */
export function usePublishTranslationMutation() {
  const apply = useApplySopDetail();
  return useMutation({
    mutationKey: ["sop", "translation", "publish"],
    mutationFn: ({ sopUuid, language }: { sopUuid: string; language: string }) =>
      sopExtrasApi.publishTranslation(sopUuid, language),
    onSuccess: apply,
  });
}
