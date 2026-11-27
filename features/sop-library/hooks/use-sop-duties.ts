"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { sopKeys, sopPhase4Api, type SopDuty, type SopDutyWrite } from "@/entities/sop";
import { useScopeKey } from "@/shared/tenancy";

/**
 * `PUT …/duties` — the SOP's whole duty list, in order (rows keep their
 * `uuid`). The answer is the list as stored and goes on its read at once.
 * No toast here: the caller says a 409 (retired) or 422 (a schedule field)
 * as sent.
 */
export function useSetSopDutiesMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["sop", "duties", "set"],
    mutationFn: ({ sopUuid, duties }: { sopUuid: string; duties: SopDutyWrite[] }) =>
      sopPhase4Api.setDuties(sopUuid, duties),
    onSuccess: (duties: SopDuty[], { sopUuid }) => {
      queryClient.setQueryData(sopKeys.duties(scopeKey, sopUuid), duties);
    },
  });
}
