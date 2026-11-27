"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceTelephonyApi } from "../api/requests";
import { voiceTelephonyKeys } from "../api/query-keys";
import type { ImportTwilioNumberRequest, PhoneNumberUpdate } from "../model/types";

function useInvalidatePhoneNumbers() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () =>
    queryClient.invalidateQueries({ queryKey: voiceTelephonyKeys.phoneNumbers(scopeKey) });
}

export function useImportTwilioNumberMutation() {
  const invalidate = useInvalidatePhoneNumbers();
  return useMutation({
    mutationFn: (data: ImportTwilioNumberRequest) => voiceTelephonyApi.importTwilioNumber(data),
    onSuccess: () => invalidate(),
  });
}

export function useUpdatePhoneNumberMutation() {
  const invalidate = useInvalidatePhoneNumbers();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: PhoneNumberUpdate }) =>
      voiceTelephonyApi.updatePhoneNumber(uuid, data),
    onSuccess: () => invalidate(),
  });
}

export function useDeletePhoneNumberMutation() {
  const invalidate = useInvalidatePhoneNumbers();
  return useMutation({
    mutationFn: (uuid: string) => voiceTelephonyApi.deletePhoneNumber(uuid),
    onSuccess: () => invalidate(),
  });
}
