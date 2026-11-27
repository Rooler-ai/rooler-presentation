"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOnboardingTemplatesApi } from "../api/requests";
import { hrOnboardingTemplatesKeys } from "../api/query-keys";
import type { HrOnboardingTemplatesListOnboardingTemplatesParams } from "../model/types";

export function useOnboardingTemplatesQuery(
  params: HrOnboardingTemplatesListOnboardingTemplatesParams = {},
) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrOnboardingTemplatesKeys.list(scopeKey, params),
    queryFn: () => hrOnboardingTemplatesApi.list(params),
    enabled: Boolean(scopeKey),
  });
}
