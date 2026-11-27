"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { voiceAiListPhoneNumbers } from "@/shared/api/generated/voice-ai/voice-ai";
import type { PhoneNumberRead } from "@/shared/api/generated/models";

/**
 * Registered BYO phone numbers (Twilio/SIP imports) — used by the trigger and
 * batch forms to gate the "Custom" outbound-number option and let the user
 * pick a specific number when picking Custom.
 *
 * Lives in `entities/voice-assistant` (not `features/voice-telephony`) so the
 * trigger form can consume it without violating FSD boundaries.
 */
export function useByoPhoneNumbersQuery() {
  const scopeKey = useScopeKey();
  return useQuery<PhoneNumberRead[]>({
    queryKey: ["byo-phone-numbers", scopeKey] as const,
    queryFn: () => voiceAiListPhoneNumbers(),
    enabled: Boolean(scopeKey),
  });
}
