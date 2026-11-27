"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrLeaveRequestsApi } from "../api/requests";
import { hrLeaveRequestsKeys } from "../api/query-keys";

/** Active offboarding reasons, for Convert to separation (needs `offboarding_template:read`). */
export function useLeaveOffboardingReasonsQuery() {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrLeaveRequestsKeys.offboardingReasons(scopeKey),
    queryFn: () => hrLeaveRequestsApi.offboardingReasons(),
    enabled: Boolean(scopeKey),
    select: (reasons) => reasons.filter((reason) => reason.is_active),
  });
}

/** Active offboarding templates, for Convert to separation. */
export function useLeaveOffboardingTemplatesQuery() {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrLeaveRequestsKeys.offboardingTemplates(scopeKey),
    queryFn: () => hrLeaveRequestsApi.offboardingTemplates(),
    enabled: Boolean(scopeKey),
    select: (page) => (page.items ?? []).filter((template) => template.is_active),
  });
}
