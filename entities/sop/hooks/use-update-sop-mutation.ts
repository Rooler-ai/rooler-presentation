"use client";

import { useMutation } from "@tanstack/react-query";

import type { SopUpdate } from "@/shared/api/generated/models";

import { sopApi } from "../api/requests";
import { useApplySopDetail } from "./use-sop-cache";

/**
 * `PATCH /core/sops/{uuid}` — title, category, cadence, `members_can_edit`,
 * `department_uuid` (`sop:publish` only) and, from phase 2, the audience and
 * acknowledgment settings. No toast here: the caller picks what the user sees
 * (a 409 duplicate title belongs on the title field).
 */
export function useUpdateSopMutation() {
  const apply = useApplySopDetail();
  return useMutation({
    mutationKey: ["sop", "update"],
    mutationFn: ({ sopUuid, body }: { sopUuid: string; body: SopUpdate }) =>
      sopApi.update(sopUuid, body),
    onSuccess: apply,
  });
}
