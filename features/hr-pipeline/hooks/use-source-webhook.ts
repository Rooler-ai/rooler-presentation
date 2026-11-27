"use client";

import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { hrPipelineApi, hrPipelineKeys, type SourceWebhookRead } from "@/entities/hr-pipeline";
import { useScopeKey } from "@/shared/tenancy";

import { oneTimeSecretOf, withoutSecret } from "../lib/source-webhook";

/** Receives the one-time secret of a response; never stored in a cache. */
export type OnSourceWebhookSecret = (secret: string) => void;

/** The latest `onSecret` in a ref, so a request in flight hands it to the current render. */
const useLatest = <T>(value: T) => {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
};

/**
 * A source's lead webhook at one company (`lead:create` on the backend). The
 * first GET creates the webhook and is the only read that carries the plain
 * secret, so the query never re-runs on its own (no retry, no refetch on
 * mount / focus / reconnect, never stale) and the secret goes to `onSecret`
 * from inside the `queryFn` — the cache only ever holds `secret: null`.
 * `companyUuid: null` (several companies, none picked yet) → idle.
 */
export function useSourceWebhookQuery({
  sourceUuid,
  companyUuid,
  onSecret,
}: {
  sourceUuid: string;
  companyUuid: string | null;
  onSecret: OnSourceWebhookSecret;
}) {
  const scopeKey = useScopeKey();
  const onSecretRef = useLatest(onSecret);
  return useQuery({
    queryKey: hrPipelineKeys.sourceWebhook(scopeKey, companyUuid ?? "", sourceUuid),
    queryFn: async () => {
      const webhook = await hrPipelineApi.getSourceWebhook(sourceUuid, companyUuid as string);
      const secret = oneTimeSecretOf(webhook);
      if (secret) onSecretRef.current(secret);
      return withoutSecret(webhook);
    },
    enabled: Boolean(scopeKey) && Boolean(companyUuid),
    retry: false,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * "Rotate secret": the old secret stops working at once. The new one goes to
 * `onSecret` from inside the `mutationFn`, so neither the mutation's `data`
 * nor the query cache (updated to the masked value + `secret_rotated_at`)
 * holds it.
 */
export function useRotateSourceWebhookSecretMutation({
  sourceUuid,
  companyUuid,
  onSecret,
}: {
  sourceUuid: string;
  companyUuid: string;
  onSecret: OnSourceWebhookSecret;
}) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const onSecretRef = useLatest(onSecret);
  return useMutation({
    mutationFn: async () => {
      const webhook = await hrPipelineApi.rotateSourceWebhookSecret(sourceUuid, companyUuid);
      const secret = oneTimeSecretOf(webhook);
      if (secret) onSecretRef.current(secret);
      return withoutSecret(webhook);
    },
    onSuccess: (masked) => {
      queryClient.setQueryData<SourceWebhookRead>(
        hrPipelineKeys.sourceWebhook(scopeKey, companyUuid, sourceUuid),
        masked,
      );
    },
  });
}

/** "Send test lead": a sample signed with the secret and checked like a real lead. Nothing is stored. */
export function useSendTestLeadMutation({
  sourceUuid,
  companyUuid,
}: {
  sourceUuid: string;
  companyUuid: string;
}) {
  return useMutation({
    mutationFn: () => hrPipelineApi.sendTestLead(sourceUuid, companyUuid),
  });
}
