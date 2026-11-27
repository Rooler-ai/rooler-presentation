"use client";

import { useMutation } from "@tanstack/react-query";

import { sopDraftApi, useApplySopDetail, type SopPublishBody } from "@/entities/sop";

/** `POST /core/sops/{uuid}/publish` — answers the SOP, put in the page's cache. The caller toasts and navigates. */
export function usePublishSopMutation() {
  const apply = useApplySopDetail();
  return useMutation({
    mutationKey: ["sop", "publish"],
    mutationFn: ({ sopUuid, body }: { sopUuid: string; body: SopPublishBody }) =>
      sopDraftApi.publish(sopUuid, body),
    onSuccess: apply,
  });
}
