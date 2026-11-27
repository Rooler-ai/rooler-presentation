"use client";

import { useMutation } from "@tanstack/react-query";

import { sopApi, useApplySopDetail, type SopCreate } from "@/entities/sop";

/** `POST /core/sops` — start an SOP (optionally copied from another). The caller toasts and navigates. */
export function useCreateSopMutation() {
  const apply = useApplySopDetail();
  return useMutation({
    mutationKey: ["sop", "create"],
    mutationFn: (body: SopCreate) => sopApi.create(body),
    onSuccess: apply,
  });
}

/** `POST /core/sops/{uuid}/review` — "No changes needed": moves `next_review_on` on. */
export function useReviewSopMutation() {
  const apply = useApplySopDetail();
  return useMutation({
    mutationKey: ["sop", "review"],
    mutationFn: (sopUuid: string) => sopApi.review(sopUuid),
    onSuccess: apply,
  });
}

/** `POST /core/sops/{uuid}/retire` — `{ reason }` (5+ characters). */
export function useRetireSopMutation() {
  const apply = useApplySopDetail();
  return useMutation({
    mutationKey: ["sop", "retire"],
    mutationFn: ({ sopUuid, reason }: { sopUuid: string; reason: string }) =>
      sopApi.retire(sopUuid, { reason }),
    onSuccess: apply,
  });
}
